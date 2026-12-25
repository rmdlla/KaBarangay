import jwt
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import create_access_token, hash_password, verify_password
from app.db.session import get_db
from app.models.auth import Barangay, User
from app.schemas.auth import (
    ALLOWED_OFFICIAL_ROLES,
    LoginRequest,
    LoginResponse,
    SignupRequest,
    SignupResponse,
    UserSummary,
    normalize_ph_mobile_value,
)

router = APIRouter(prefix="/auth", tags=["auth"])
bearer_scheme = HTTPBearer(auto_error=False)


def _get_or_create_barangay(db: Session, payload: SignupRequest) -> Barangay:
    psgc_code = payload.psgc_code.strip()
    existing = db.query(Barangay).filter(Barangay.psgc_code == psgc_code).first()
    if existing:
        if payload.zip_code and not existing.zip_code:
            existing.zip_code = payload.zip_code.strip()
            db.add(existing)
            db.flush()
        return existing

    barangay = Barangay(
        psgc_code=psgc_code,
        barangay_name=payload.barangay_name.strip(),
        city_name=payload.city_name.strip(),
        province_name=payload.province_name.strip(),
        region_name=payload.region_name.strip(),
        zip_code=payload.zip_code.strip(),
    )
    db.add(barangay)
    db.flush()
    return barangay


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if not credentials or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid authentication token.",
        )

    try:
        payload = jwt.decode(
            credentials.credentials,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
        )
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired. Please sign in again.",
        )
    except jwt.PyJWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token.",
        )

    sub = payload.get("sub")
    if not sub:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token payload.",
        )

    try:
        user_id = int(sub)
    except (TypeError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token subject.",
        )

    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found.",
        )

    if user.status != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Account is not active (status: {user.status}).",
        )

    return user


@router.post("/signup", response_model=SignupResponse, status_code=status.HTTP_201_CREATED)
def signup(payload: SignupRequest, db: Session = Depends(get_db)) -> SignupResponse:
    if not payload.privacy_accepted:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You must accept the RA 10173 Data Privacy notice to register.",
        )

    normalized_email = payload.email.strip().lower()
    existing_user = db.query(User).filter(User.email == normalized_email).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists.",
        )

    barangay = _get_or_create_barangay(db, payload)

    if payload.is_official_request:
        requested = (payload.requested_role or "staff").strip().lower()
        if requested not in ALLOWED_OFFICIAL_ROLES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid official role selected.",
            )
        assigned_role = requested
        assigned_status = "pending"
        message = (
            "Registration submitted! Your account is under review. "
            "We will notify you via email once approved."
        )
    else:
        assigned_role = "resident"
        assigned_status = "active"
        message = "Account created successfully."

    user = User(
        barangay_id=barangay.id,
        first_name=payload.first_name.strip(),
        middle_name=payload.middle_name.strip() if payload.middle_name else None,
        last_name=payload.last_name.strip(),
        suffix=payload.suffix,
        mobile_number=normalize_ph_mobile_value(payload.mobile),
        email=normalized_email,
        password_hash=hash_password(payload.password),
        house_bldg=payload.house_no.strip() if payload.house_no else None,
        street_purok=payload.street_purok.strip(),
        zip_code=payload.zip_code.strip(),
        privacy_accepted=True,
        role=assigned_role,
        status=assigned_status,
    )

    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email or conflicting details already exists.",
        )
    db.refresh(user)

    return SignupResponse(
        id=user.id,
        email=user.email,
        role=user.role,
        status=user.status,
        message=message,
    )


@router.post("/login", response_model=LoginResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> LoginResponse:
    normalized_email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == normalized_email).first()

    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if user.status == "pending":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your official account is still pending approval. We will notify you via email once approved.",
        )

    if user.status != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Account is not active (status: {user.status}).",
        )

    token = create_access_token(
        subject=user.id,
        extra_claims={
            "role": user.role,
            "barangay_id": user.barangay_id,
            "status": user.status,
        },
    )

    return LoginResponse(
        access_token=token,
        user=UserSummary(
            id=user.id,
            barangay_id=user.barangay_id,
            first_name=user.first_name,
            middle_name=user.middle_name,
            last_name=user.last_name,
            suffix=user.suffix,
            email=user.email,
            role=user.role,
            status=user.status,
        ),
    )


@router.get("/me", response_model=UserSummary)
def read_current_user(current_user: User = Depends(get_current_user)) -> UserSummary:
    return UserSummary(
        id=current_user.id,
        barangay_id=current_user.barangay_id,
        first_name=current_user.first_name,
        middle_name=current_user.middle_name,
        last_name=current_user.last_name,
        suffix=current_user.suffix,
        email=current_user.email,
        role=current_user.role,
        status=current_user.status,
    )