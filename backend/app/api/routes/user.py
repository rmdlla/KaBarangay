from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.auth import Barangay, User
from app.schemas.profile import (
    AvatarUploadResponse,
    ProfilePatchRequest,
    UserProfileResponse,
)

router = APIRouter(tags=["users"])

UPLOAD_DIR = Path("uploads/avatars")
MAX_AVATAR_BYTES = 2 * 1024 * 1024
ALLOWED_CONTENT_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}


def _build_full_name(user: User) -> str:
    return " ".join(
        part for part in [user.first_name, user.middle_name, user.last_name, user.suffix] if part
    )


def _to_profile_response(user: User) -> UserProfileResponse:
    brgy = user.barangay
    house_val = user.house_unit_no or user.house_bldg
    region_val = user.region_name or (brgy.region_name if brgy else None)
    province_val = user.province_name or (brgy.province_name if brgy else None)
    city_val = user.city_name or (brgy.city_name if brgy else None)
    barangay_val = user.barangay_name or (brgy.barangay_name if brgy else None)
    psgc_val = user.barangay_code or (brgy.psgc_code if brgy else None)

    return UserProfileResponse(
        id=user.id,
        barangay_id=user.barangay_id,
        first_name=user.first_name,
        middle_name=user.middle_name,
        last_name=user.last_name,
        suffix=user.suffix,
        full_name=_build_full_name(user),
        email=user.email,
        contact_number=user.mobile_number,
        mobile_number=user.mobile_number,
        role=user.role,
        status=user.status,
        birth_date=user.birth_date,
        birth_place=user.birth_place,
        sex=user.sex,
        civil_status=user.civil_status,
        citizenship=user.citizenship,
        house_unit_no=house_val,
        house_bldg=user.house_bldg,
        street_purok=user.street_purok,
        zip_code=user.zip_code,
        psgc_code=psgc_val,
        region_name=region_val,
        province_name=province_val,
        city_name=city_val,
        barangay_name=barangay_val,
        residency_since=user.residency_since,
        emergency_contact_name=user.emergency_contact_name,
        emergency_contact_phone=user.emergency_contact_phone,
        avatar_url=user.avatar_url,
        profile_updated_at=user.profile_updated_at,
    )


def _clean_str(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned or None


@router.get("/users/me", response_model=UserProfileResponse)
def get_me(current_user: User = Depends(get_current_user)) -> UserProfileResponse:
    return _to_profile_response(current_user)


@router.patch("/me/profile", response_model=UserProfileResponse)
def update_my_profile(
    payload: ProfilePatchRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserProfileResponse:
    data = payload.model_dump(exclude_unset=True)

    if "first_name" in data and data["first_name"] is not None:
        current_user.first_name = data["first_name"].strip()
    if "middle_name" in data:
        current_user.middle_name = _clean_str(data["middle_name"])
    if "last_name" in data and data["last_name"] is not None:
        current_user.last_name = data["last_name"].strip()
    if "suffix" in data:
        current_user.suffix = data["suffix"]

    if "birth_date" in data:
        current_user.birth_date = data["birth_date"]
    if "birth_place" in data:
        current_user.birth_place = _clean_str(data["birth_place"])
    if "sex" in data:
        current_user.sex = _clean_str(data["sex"])
    if "civil_status" in data:
        current_user.civil_status = _clean_str(data["civil_status"])
    if "citizenship" in data:
        current_user.citizenship = _clean_str(data["citizenship"])

    if "house_unit_no" in data:
        cleaned_house = _clean_str(data["house_unit_no"])
        current_user.house_unit_no = cleaned_house
        current_user.house_bldg = cleaned_house
    if "street_purok" in data and data["street_purok"] is not None:
        current_user.street_purok = data["street_purok"].strip()
    if "zip_code" in data and data["zip_code"] is not None:
        cleaned_zip = data["zip_code"].strip()
        if cleaned_zip:
            current_user.zip_code = cleaned_zip

    if "region_name" in data:
        current_user.region_name = _clean_str(data["region_name"])
    if "province_name" in data:
        current_user.province_name = _clean_str(data["province_name"])
    if "city_name" in data:
        current_user.city_name = _clean_str(data["city_name"])
    if "barangay_name" in data:
        current_user.barangay_name = _clean_str(data["barangay_name"])

    if "residency_since" in data:
        current_user.residency_since = data["residency_since"]
    if "emergency_contact_name" in data:
        current_user.emergency_contact_name = _clean_str(data["emergency_contact_name"])
    if "emergency_contact_phone" in data:
        current_user.emergency_contact_phone = _clean_str(data["emergency_contact_phone"])

    psgc_code = _clean_str(data.get("psgc_code"))
    if psgc_code:
        current_user.barangay_code = psgc_code
        existing_brgy = db.query(Barangay).filter(Barangay.psgc_code == psgc_code).first()
        if not existing_brgy:
            barangay_name = _clean_str(data.get("barangay_name"))
            city_name = _clean_str(data.get("city_name"))
            province_name = _clean_str(data.get("province_name"))
            region_name = _clean_str(data.get("region_name"))
            if barangay_name and city_name and province_name and region_name:
                existing_brgy = Barangay(
                    psgc_code=psgc_code,
                    barangay_name=barangay_name,
                    city_name=city_name,
                    province_name=province_name,
                    region_name=region_name,
                    zip_code=current_user.zip_code,
                )
                db.add(existing_brgy)
                db.flush()
        if existing_brgy:
            current_user.barangay_id = existing_brgy.id

    current_user.profile_updated_at = datetime.now(timezone.utc)
    db.add(current_user)
    db.commit()
    db.refresh(current_user)

    return _to_profile_response(current_user)


@router.post("/me/avatar", response_model=AvatarUploadResponse)
async def upload_my_avatar(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AvatarUploadResponse:
    ext = ALLOWED_CONTENT_TYPES.get(file.content_type or "")
    if not ext:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only JPG, PNG, and WEBP images are allowed.",
        )

    content = await file.read()
    if len(content) > MAX_AVATAR_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Image size must not exceed 2MB.",
        )

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    filename = f"user_{current_user.id}_{uuid4().hex}{ext}"
    file_path = UPLOAD_DIR / filename
    file_path.write_bytes(content)

    avatar_url = f"/uploads/avatars/{filename}"
    current_user.avatar_url = avatar_url
    current_user.profile_updated_at = datetime.now(timezone.utc)
    db.add(current_user)
    db.commit()

    return AvatarUploadResponse(avatar_url=avatar_url)