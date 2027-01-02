from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.auth import User
from app.models.senior_registration import SeniorRegistration
from app.schemas.senior_registration import (
    SeniorRegistrationCancelPayload,
    SeniorRegistrationCreate,
    SeniorRegistrationListResponse,
    SeniorRegistrationResponse,
    SeniorRegistrationStatusPatch,
)

router = APIRouter(prefix="/registrations/senior", tags=["senior-registrations"])

UPLOADS_ROOT = Path("uploads/senior_registrations")
MAX_FILE_BYTES = 10 * 1024 * 1024
ALLOWED_PROOF_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "application/pdf": ".pdf",
}


def _generate_osca_no(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    for _ in range(20):
        suffix = uuid4().int % 10000
        code = f"OSCA-{year}-{suffix:04d}"
        exists = db.query(SeniorRegistration.id).filter(SeniorRegistration.osca_no == code).first()
        if not exists:
            return code
    return f"OSCA-{year}-{uuid4().hex[:6].upper()}"


def _to_response(rec: SeniorRegistration) -> SeniorRegistrationResponse:
    return SeniorRegistrationResponse(
        id=rec.id,
        osca_no=rec.osca_no,
        user_id=rec.user_id,
        barangay_id=rec.barangay_id,
        applicant_full_name=rec.applicant_full_name,
        first_name=rec.first_name,
        middle_name=rec.middle_name,
        last_name=rec.last_name,
        sex=rec.sex,
        civil_status=rec.civil_status,
        classification=rec.classification,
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


async def _save_upload(osca_no: str, kind: str, upload: UploadFile | None) -> str | None:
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
    dest_dir = UPLOADS_ROOT / osca_no
    dest_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"{kind}_{uuid4().hex}{ext}"
    (dest_dir / stored_name).write_bytes(content)
    return f"/uploads/senior_registrations/{osca_no}/{stored_name}"


@router.post("", response_model=SeniorRegistrationResponse, status_code=status.HTTP_201_CREATED)
def create_senior_registration(
    payload: SeniorRegistrationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SeniorRegistrationResponse:
    osca_no = _generate_osca_no(db)
    data = payload.model_dump()

    rec = SeniorRegistration(
        osca_no=osca_no,
        user_id=current_user.id,
        barangay_id=current_user.barangay_id,
        applicant_full_name=data["applicant_full_name"].strip(),
        first_name=data["first_name"].strip(),
        middle_name=(data.get("middle_name") or "").strip(),
        last_name=data["last_name"].strip(),
        sex=(data.get("sex") or "M").strip(),
        civil_status=(data.get("civil_status") or "Single").strip(),
        classification=(data.get("classification") or "Pensioner").strip(),
        contact_no=(data.get("contact_no") or "").strip(),
        address_summary=(data.get("address_summary") or "").strip(),
        status="submitted",
        payload=data.get("payload") or {},
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return _to_response(rec)


@router.post("/upload", response_model=SeniorRegistrationResponse, status_code=status.HTTP_201_CREATED)
async def create_senior_registration_with_files(
    first_name: str = Form(...),
    middle_name: str = Form(""),
    last_name: str = Form(...),
    sex: str = Form("M"),
    civil_status: str = Form("Single"),
    classification: str = Form("Pensioner"),
    contact_no: str = Form(""),
    address_summary: str = Form(""),
    photo: UploadFile | None = File(None),
    signature: UploadFile | None = File(None),
    valid_ids: list[UploadFile] = File(default=[]),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SeniorRegistrationResponse:
    osca_no = _generate_osca_no(db)
    full_name = " ".join(x.strip() for x in [first_name, middle_name, last_name] if x and x.strip())

    extra_payload: dict = {}
    photo_url = await _save_upload(osca_no, "photo", photo)
    sig_url = await _save_upload(osca_no, "signature", signature)
    if photo_url:
        extra_payload["photo_url"] = photo_url
    if sig_url:
        extra_payload["signature_url"] = sig_url

    valid_id_urls: list[str] = []
    for idx, f in enumerate(valid_ids or []):
        saved = await _save_upload(osca_no, f"valid_id_{idx + 1}", f)
        if saved:
            valid_id_urls.append(saved)
    if valid_id_urls:
        extra_payload["valid_id_urls"] = valid_id_urls

    rec = SeniorRegistration(
        osca_no=osca_no,
        user_id=current_user.id,
        barangay_id=current_user.barangay_id,
        applicant_full_name=full_name,
        first_name=first_name.strip(),
        middle_name=middle_name.strip(),
        last_name=last_name.strip(),
        sex=sex.strip(),
        civil_status=civil_status.strip(),
        classification=classification.strip(),
        contact_no=contact_no.strip(),
        address_summary=address_summary.strip(),
        status="submitted",
        payload=extra_payload,
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return _to_response(rec)


@router.get("/me", response_model=SeniorRegistrationListResponse)
def list_my_senior_registrations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SeniorRegistrationListResponse:
    rows = (
        db.query(SeniorRegistration)
        .filter(SeniorRegistration.user_id == current_user.id)
        .order_by(SeniorRegistration.submitted_at.desc())
        .all()
    )
    return SeniorRegistrationListResponse(
        items=[_to_response(r) for r in rows],
        claimed_count=sum(1 for r in rows if r.status in ("claimed", "approved")),
        active_count=sum(1 for r in rows if r.status not in ("claimed", "approved", "cancelled")),
    )


@router.get("/{osca_no}", response_model=SeniorRegistrationResponse)
def get_senior_registration(
    osca_no: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SeniorRegistrationResponse:
    rec = db.query(SeniorRegistration).filter(SeniorRegistration.osca_no == osca_no).first()
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Senior registration not found.")
    if rec.user_id != current_user.id and current_user.role not in ("admin", "official", "staff"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    return _to_response(rec)


@router.patch("/{osca_no}/cancel", response_model=SeniorRegistrationResponse)
def cancel_senior_registration(
    osca_no: str,
    payload: SeniorRegistrationCancelPayload,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SeniorRegistrationResponse:
    rec = (
        db.query(SeniorRegistration)
        .filter(SeniorRegistration.osca_no == osca_no, SeniorRegistration.user_id == current_user.id)
        .first()
    )
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Senior registration not found.")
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


@router.patch("/{osca_no}/status", response_model=SeniorRegistrationResponse)
def patch_senior_registration_status(
    osca_no: str,
    payload: SeniorRegistrationStatusPatch,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SeniorRegistrationResponse:
    if current_user.role not in ("admin", "official", "staff"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Officials only.")
    rec = db.query(SeniorRegistration).filter(SeniorRegistration.osca_no == osca_no).first()
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Senior registration not found.")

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


@router.post("/{osca_no}/soft-copy", response_model=SeniorRegistrationResponse)
async def upload_senior_soft_copy_pdf(
    osca_no: str,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SeniorRegistrationResponse:
    if current_user.role not in ("admin", "official", "staff"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Officials only.")
    rec = db.query(SeniorRegistration).filter(SeniorRegistration.osca_no == osca_no).first()
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Senior registration not found.")
    if file.content_type != "application/pdf":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Soft copy must be a PDF file.")

    content = await file.read()
    if len(content) > MAX_FILE_BYTES:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="PDF exceeds 10MB limit.")

    dest_dir = UPLOADS_ROOT / osca_no / "soft_copy"
    dest_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"soft_copy_{uuid4().hex}.pdf"
    (dest_dir / stored_name).write_bytes(content)

    rec.soft_copy_url = f"/uploads/senior_registrations/{osca_no}/soft_copy/{stored_name}"
    rec.soft_copy_filename = file.filename or f"{osca_no}.pdf"
    if not rec.claimed_at:
        rec.claimed_at = datetime.now(timezone.utc)
    if rec.status not in ("claimed", "approved"):
        rec.status = "claimed"

    db.add(rec)
    db.commit()
    db.refresh(rec)
    return _to_response(rec)


@router.delete("/{osca_no}", status_code=status.HTTP_204_NO_CONTENT)
def delete_senior_registration(
    osca_no: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    rec = (
        db.query(SeniorRegistration)
        .filter(SeniorRegistration.osca_no == osca_no, SeniorRegistration.user_id == current_user.id)
        .first()
    )
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Senior registration not found.")
    if rec.status in ("claimed", "approved"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Claimed registrations cannot be deleted.",
        )
    db.delete(rec)
    db.commit()