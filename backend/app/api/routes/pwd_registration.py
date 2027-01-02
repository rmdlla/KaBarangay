from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.auth import User
from app.models.pwd_registration import PwdRegistration
from app.schemas.pwd_registration import (
    PwdRegistrationCancelPayload,
    PwdRegistrationCreate,
    PwdRegistrationListResponse,
    PwdRegistrationResponse,
    PwdRegistrationStatusPatch,
)

router = APIRouter(prefix="/registrations/pwd", tags=["pwd-registrations"])

UPLOADS_ROOT = Path("uploads/pwd_registrations")
MAX_FILE_BYTES = 10 * 1024 * 1024
ALLOWED_PROOF_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "application/pdf": ".pdf",
}


def _generate_pwd_no(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    for _ in range(20):
        suffix = uuid4().int % 10000
        code = f"PWD-{year}-{suffix:04d}"
        exists = db.query(PwdRegistration.id).filter(PwdRegistration.pwd_no == code).first()
        if not exists:
            return code
    return f"PWD-{year}-{uuid4().hex[:6].upper()}"


def _to_response(rec: PwdRegistration) -> PwdRegistrationResponse:
    return PwdRegistrationResponse(
        id=rec.id,
        pwd_no=rec.pwd_no,
        user_id=rec.user_id,
        barangay_id=rec.barangay_id,
        applicant_full_name=rec.applicant_full_name,
        first_name=rec.first_name,
        middle_name=rec.middle_name,
        last_name=rec.last_name,
        disability_type=rec.disability_type,
        sex=rec.sex,
        civil_status=rec.civil_status,
        contact_no=rec.contact_no,
        address_summary=rec.address_summary,
        status=rec.status,
        cancel_reason=rec.cancel_reason,
        cancelled_at=rec.cancelled_at,
        submitted_at=rec.submitted_at,
        reviewed_at=rec.reviewed_at,
        ready_at=rec.ready_at,
        claimed_at=rec.claimed_at,
        soft_copy_url=rec.soft_copy_url,
        soft_copy_filename=rec.soft_copy_filename,
        payload=rec.payload or {},
    )


async def _save_upload(pwd_no: str, kind: str, upload: UploadFile | None) -> str | None:
    if upload is None or not upload.filename:
        return None
    ext = ALLOWED_PROOF_TYPES.get(upload.content_type or "")
    if not ext:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file type for {kind}. Allowed: JPG, PNG, WEBP, PDF.",
        )
    content = await upload.read()
    if len(content) > MAX_FILE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File {kind} exceeds 10MB limit.",
        )
    dest_dir = UPLOADS_ROOT / pwd_no
    dest_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"{kind}_{uuid4().hex}{ext}"
    (dest_dir / stored_name).write_bytes(content)
    return f"/uploads/pwd_registrations/{pwd_no}/{stored_name}"


@router.post("", response_model=PwdRegistrationResponse, status_code=status.HTTP_201_CREATED)
def create_pwd_registration(
    payload: PwdRegistrationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PwdRegistrationResponse:
    pwd_no = _generate_pwd_no(db)
    data = payload.model_dump()

    rec = PwdRegistration(
        pwd_no=pwd_no,
        user_id=current_user.id,
        barangay_id=current_user.barangay_id,
        applicant_full_name=data["applicant_full_name"].strip(),
        first_name=data["first_name"].strip(),
        middle_name=(data.get("middle_name") or "").strip(),
        last_name=data["last_name"].strip(),
        disability_type=(data.get("disability_type") or "").strip(),
        sex=(data.get("sex") or "").strip(),
        civil_status=(data.get("civil_status") or "").strip(),
        contact_no=(data.get("contact_no") or "").strip(),
        address_summary=(data.get("address_summary") or "").strip(),
        status="submitted",
        payload=data.get("payload") or {},
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return _to_response(rec)


@router.post("/upload", response_model=PwdRegistrationResponse, status_code=status.HTTP_201_CREATED)
async def create_pwd_registration_with_files(
    first_name: str = Form(...),
    middle_name: str = Form(""),
    last_name: str = Form(...),
    disability_type: str = Form(""),
    sex: str = Form(""),
    civil_status: str = Form(""),
    contact_no: str = Form(""),
    address_summary: str = Form(""),
    photo: UploadFile | None = File(None),
    requirements: list[UploadFile] = File(default=[]),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PwdRegistrationResponse:
    pwd_no = _generate_pwd_no(db)
    full_name = " ".join(x.strip() for x in [first_name, middle_name, last_name] if x and x.strip())

    extra_payload: dict = {}
    photo_url = await _save_upload(pwd_no, "photo", photo)
    if photo_url:
        extra_payload["photo_url"] = photo_url

    req_urls: list[str] = []
    for idx, f in enumerate(requirements or []):
        saved = await _save_upload(pwd_no, f"requirement_{idx + 1}", f)
        if saved:
            req_urls.append(saved)
    if req_urls:
        extra_payload["requirement_urls"] = req_urls

    rec = PwdRegistration(
        pwd_no=pwd_no,
        user_id=current_user.id,
        barangay_id=current_user.barangay_id,
        applicant_full_name=full_name,
        first_name=first_name.strip(),
        middle_name=middle_name.strip(),
        last_name=last_name.strip(),
        disability_type=disability_type.strip(),
        sex=sex.strip(),
        civil_status=civil_status.strip(),
        contact_no=contact_no.strip(),
        address_summary=address_summary.strip(),
        status="submitted",
        payload=extra_payload,
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return _to_response(rec)


@router.get("/me", response_model=PwdRegistrationListResponse)
def list_my_pwd_registrations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PwdRegistrationListResponse:
    rows = (
        db.query(PwdRegistration)
        .filter(PwdRegistration.user_id == current_user.id)
        .order_by(PwdRegistration.submitted_at.desc())
        .all()
    )
    return PwdRegistrationListResponse(
        items=[_to_response(r) for r in rows],
        claimed_count=sum(1 for r in rows if r.status in ("claimed", "approved")),
        active_count=sum(1 for r in rows if r.status not in ("claimed", "approved", "cancelled")),
    )


@router.get("/{pwd_no}", response_model=PwdRegistrationResponse)
def get_pwd_registration(
    pwd_no: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PwdRegistrationResponse:
    rec = db.query(PwdRegistration).filter(PwdRegistration.pwd_no == pwd_no).first()
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="PWD registration not found.")
    if rec.user_id != current_user.id and current_user.role not in ("admin", "official", "staff"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    return _to_response(rec)


@router.patch("/{pwd_no}/cancel", response_model=PwdRegistrationResponse)
def cancel_pwd_registration(
    pwd_no: str,
    payload: PwdRegistrationCancelPayload,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PwdRegistrationResponse:
    rec = (
        db.query(PwdRegistration)
        .filter(PwdRegistration.pwd_no == pwd_no, PwdRegistration.user_id == current_user.id)
        .first()
    )
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="PWD registration not found.")
    if rec.status in ("claimed", "approved", "cancelled"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot cancel a registration that is already {rec.status}.",
        )
    reason = payload.reason.strip()
    if len(reason) < 3:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Reason must be at least 3 chars.")

    rec.status = "cancelled"
    rec.cancel_reason = reason
    rec.cancelled_at = datetime.now(timezone.utc)
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return _to_response(rec)


@router.patch("/{pwd_no}/status", response_model=PwdRegistrationResponse)
def patch_pwd_registration_status(
    pwd_no: str,
    payload: PwdRegistrationStatusPatch,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PwdRegistrationResponse:
    if current_user.role not in ("admin", "official", "staff"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Officials only.")
    rec = db.query(PwdRegistration).filter(PwdRegistration.pwd_no == pwd_no).first()
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="PWD registration not found.")

    now = datetime.now(timezone.utc)
    rec.status = payload.status
    if payload.status == "review" and not rec.reviewed_at:
        rec.reviewed_at = now
    elif payload.status == "ready" and not rec.ready_at:
        rec.ready_at = now
    elif payload.status in ("claimed", "approved") and not rec.claimed_at:
        rec.claimed_at = now

    db.add(rec)
    db.commit()
    db.refresh(rec)
    return _to_response(rec)


@router.post("/{pwd_no}/soft-copy", response_model=PwdRegistrationResponse)
async def upload_pwd_soft_copy_pdf(
    pwd_no: str,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PwdRegistrationResponse:
    if current_user.role not in ("admin", "official", "staff"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Officials only.")
    rec = db.query(PwdRegistration).filter(PwdRegistration.pwd_no == pwd_no).first()
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="PWD registration not found.")
    if file.content_type != "application/pdf":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Soft copy must be a PDF file.")

    content = await file.read()
    if len(content) > MAX_FILE_BYTES:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="PDF exceeds 10MB limit.")

    dest_dir = UPLOADS_ROOT / pwd_no / "soft_copy"
    dest_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"soft_copy_{uuid4().hex}.pdf"
    (dest_dir / stored_name).write_bytes(content)

    rec.soft_copy_url = f"/uploads/pwd_registrations/{pwd_no}/soft_copy/{stored_name}"
    rec.soft_copy_filename = file.filename or f"{pwd_no}.pdf"
    if not rec.claimed_at:
        rec.claimed_at = datetime.now(timezone.utc)
    if rec.status not in ("claimed", "approved"):
        rec.status = "claimed"

    db.add(rec)
    db.commit()
    db.refresh(rec)
    return _to_response(rec)


@router.delete("/{pwd_no}", status_code=status.HTTP_204_NO_CONTENT)
def delete_pwd_registration(
    pwd_no: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    rec = (
        db.query(PwdRegistration)
        .filter(PwdRegistration.pwd_no == pwd_no, PwdRegistration.user_id == current_user.id)
        .first()
    )
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="PWD registration not found.")
    if rec.status in ("claimed", "approved"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Claimed registrations cannot be deleted.",
        )
    db.delete(rec)
    db.commit()