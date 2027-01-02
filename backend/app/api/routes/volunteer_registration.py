from datetime import datetime, timezone
import json
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.auth import User
from app.models.volunteer_registration import VolunteerRegistration
from app.schemas.volunteer_registration import (
    VolunteerRegistrationCancelPayload,
    VolunteerRegistrationCreate,
    VolunteerRegistrationListResponse,
    VolunteerRegistrationResponse,
    VolunteerRegistrationStatusPatch,
)

router = APIRouter(prefix="/registrations/volunteer", tags=["volunteer-registrations"])

UPLOADS_ROOT = Path("uploads/volunteer_registrations")
MAX_FILE_BYTES = 10 * 1024 * 1024
ALLOWED_PROOF_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "application/pdf": ".pdf",
}
ALLOWED_CATEGORIES = {"HLT", "DRR", "ENV", "EDU", "EVT", "SKK"}


def _generate_reg_no(db: Session, category: str) -> str:
    cat = category.upper() if category.upper() in ALLOWED_CATEGORIES else "VOL"
    year = datetime.now(timezone.utc).year
    for _ in range(20):
        suffix = uuid4().int % 10000
        code = f"{cat}-{year}-{suffix:04d}"
        exists = db.query(VolunteerRegistration.id).filter(VolunteerRegistration.reg_no == code).first()
        if not exists:
            return code
    return f"{cat}-{year}-{uuid4().hex[:6].upper()}"


def _to_response(rec: VolunteerRegistration) -> VolunteerRegistrationResponse:
    return VolunteerRegistrationResponse(
        id=rec.id,
        reg_no=rec.reg_no,
        user_id=rec.user_id,
        barangay_id=rec.barangay_id,
        category=rec.category,
        applicant_full_name=rec.applicant_full_name,
        first_name=rec.first_name,
        middle_name=rec.middle_name,
        last_name=rec.last_name,
        suffix=rec.suffix,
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


async def _save_upload(reg_no: str, kind: str, upload: UploadFile | None) -> str | None:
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
    dest_dir = UPLOADS_ROOT / reg_no
    dest_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"{kind}_{uuid4().hex}{ext}"
    (dest_dir / stored_name).write_bytes(content)
    return f"/uploads/volunteer_registrations/{reg_no}/{stored_name}"


@router.post("", response_model=VolunteerRegistrationResponse, status_code=status.HTTP_201_CREATED)
def create_volunteer_registration(
    payload: VolunteerRegistrationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VolunteerRegistrationResponse:
    data = payload.model_dump()
    category = data["category"].upper()
    reg_no = _generate_reg_no(db, category)

    rec = VolunteerRegistration(
        reg_no=reg_no,
        user_id=current_user.id,
        barangay_id=current_user.barangay_id,
        category=category,
        applicant_full_name=data["applicant_full_name"].strip(),
        first_name=data["first_name"].strip(),
        middle_name=(data.get("middle_name") or "").strip(),
        last_name=data["last_name"].strip(),
        suffix=(data.get("suffix") or "").strip(),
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


@router.post("/upload", response_model=VolunteerRegistrationResponse, status_code=status.HTTP_201_CREATED)
async def create_volunteer_registration_with_files(
    category: str = Form(...),
    first_name: str = Form(...),
    middle_name: str = Form(""),
    last_name: str = Form(...),
    suffix: str = Form(""),
    sex: str = Form(""),
    civil_status: str = Form(""),
    contact_no: str = Form(""),
    address_summary: str = Form(""),
    payload_json: str = Form("{}"),
    photo: UploadFile | None = File(None),
    requirements: list[UploadFile] = File(default=[]),
    consent_file: UploadFile | None = File(None),
    signature_file: UploadFile | None = File(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VolunteerRegistrationResponse:
    cat = category.strip().upper()
    if cat not in ALLOWED_CATEGORIES:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid volunteer category.")

    try:
        parsed_payload = json.loads(payload_json) if payload_json else {}
        if not isinstance(parsed_payload, dict):
            parsed_payload = {}
    except Exception:
        parsed_payload = {}

    reg_no = _generate_reg_no(db, cat)
    full_name = " ".join(x.strip() for x in [first_name, middle_name, last_name, suffix] if x and x.strip())

    photo_url = await _save_upload(reg_no, "photo", photo)
    if photo_url:
        parsed_payload["photo_url"] = photo_url

    consent_url = await _save_upload(reg_no, "consent", consent_file)
    if consent_url:
        parsed_payload["consent_url"] = consent_url

    signature_url = await _save_upload(reg_no, "signature", signature_file)
    if signature_url:
        parsed_payload["signature_url"] = signature_url

    req_urls: list[str] = []
    for idx, f in enumerate(requirements or []):
        saved = await _save_upload(reg_no, f"requirement_{idx + 1}", f)
        if saved:
            req_urls.append(saved)
    if req_urls:
        parsed_payload["requirement_urls"] = req_urls

    rec = VolunteerRegistration(
        reg_no=reg_no,
        user_id=current_user.id,
        barangay_id=current_user.barangay_id,
        category=cat,
        applicant_full_name=full_name,
        first_name=first_name.strip(),
        middle_name=middle_name.strip(),
        last_name=last_name.strip(),
        suffix=suffix.strip(),
        sex=sex.strip(),
        civil_status=civil_status.strip(),
        contact_no=contact_no.strip(),
        address_summary=address_summary.strip(),
        status="submitted",
        payload=parsed_payload,
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return _to_response(rec)


@router.get("/me", response_model=VolunteerRegistrationListResponse)
def list_my_volunteer_registrations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VolunteerRegistrationListResponse:
    rows = (
        db.query(VolunteerRegistration)
        .filter(VolunteerRegistration.user_id == current_user.id)
        .order_by(VolunteerRegistration.submitted_at.desc())
        .all()
    )
    return VolunteerRegistrationListResponse(
        items=[_to_response(r) for r in rows],
        claimed_count=sum(1 for r in rows if r.status in ("claimed", "approved")),
        active_count=sum(1 for r in rows if r.status not in ("claimed", "approved", "cancelled")),
    )


@router.get("/{reg_no}", response_model=VolunteerRegistrationResponse)
def get_volunteer_registration(
    reg_no: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VolunteerRegistrationResponse:
    rec = db.query(VolunteerRegistration).filter(VolunteerRegistration.reg_no == reg_no).first()
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Volunteer registration not found.")
    if rec.user_id != current_user.id and current_user.role not in ("admin", "official", "staff"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    return _to_response(rec)


@router.patch("/{reg_no}/cancel", response_model=VolunteerRegistrationResponse)
def cancel_volunteer_registration(
    reg_no: str,
    payload: VolunteerRegistrationCancelPayload,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VolunteerRegistrationResponse:
    rec = (
        db.query(VolunteerRegistration)
        .filter(VolunteerRegistration.reg_no == reg_no, VolunteerRegistration.user_id == current_user.id)
        .first()
    )
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Volunteer registration not found.")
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


@router.patch("/{reg_no}/status", response_model=VolunteerRegistrationResponse)
def patch_volunteer_registration_status(
    reg_no: str,
    payload: VolunteerRegistrationStatusPatch,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VolunteerRegistrationResponse:
    if current_user.role not in ("admin", "official", "staff"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Officials only.")
    rec = db.query(VolunteerRegistration).filter(VolunteerRegistration.reg_no == reg_no).first()
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Volunteer registration not found.")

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


@router.post("/{reg_no}/soft-copy", response_model=VolunteerRegistrationResponse)
async def upload_volunteer_soft_copy_pdf(
    reg_no: str,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VolunteerRegistrationResponse:
    if current_user.role not in ("admin", "official", "staff"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Officials only.")
    rec = db.query(VolunteerRegistration).filter(VolunteerRegistration.reg_no == reg_no).first()
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Volunteer registration not found.")
    if file.content_type != "application/pdf":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Soft copy must be a PDF file.")

    content = await file.read()
    if len(content) > MAX_FILE_BYTES:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="PDF exceeds 10MB limit.")

    dest_dir = UPLOADS_ROOT / reg_no / "soft_copy"
    dest_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"soft_copy_{uuid4().hex}.pdf"
    (dest_dir / stored_name).write_bytes(content)

    rec.soft_copy_url = f"/uploads/volunteer_registrations/{reg_no}/soft_copy/{stored_name}"
    rec.soft_copy_filename = file.filename or f"{reg_no}.pdf"
    if not rec.claimed_at:
        rec.claimed_at = datetime.now(timezone.utc)
    if rec.status not in ("claimed", "approved"):
        rec.status = "claimed"

    db.add(rec)
    db.commit()
    db.refresh(rec)
    return _to_response(rec)


@router.delete("/{reg_no}", status_code=status.HTTP_204_NO_CONTENT)
def delete_volunteer_registration(
    reg_no: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    rec = (
        db.query(VolunteerRegistration)
        .filter(VolunteerRegistration.reg_no == reg_no, VolunteerRegistration.user_id == current_user.id)
        .first()
    )
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Volunteer registration not found.")
    if rec.status in ("claimed", "approved"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Claimed registrations cannot be deleted.",
        )
    db.delete(rec)
    db.commit()