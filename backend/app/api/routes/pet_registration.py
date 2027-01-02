from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.auth import User
from app.models.pet_registration import PetRegistration
from app.schemas.pet_registration import (
    PetRegistrationCancelPayload,
    PetRegistrationCreate,
    PetRegistrationListResponse,
    PetRegistrationResponse,
    PetRegistrationStatusPatch,
)

router = APIRouter(prefix="/registrations/pet", tags=["pet-registrations"])

UPLOADS_ROOT = Path("uploads/pet_registrations")
MAX_PDF_BYTES = 10 * 1024 * 1024
ALLOWED_PROOF_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "application/pdf": ".pdf",
}


def _generate_tag_no(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    for _ in range(20):
        suffix = uuid4().int % 10000
        code = f"PET-{year}-{suffix:04d}"
        exists = db.query(PetRegistration.id).filter(PetRegistration.tag_no == code).first()
        if not exists:
            return code
    return f"PET-{year}-{uuid4().hex[:6].upper()}"


def _to_response(rec: PetRegistration) -> PetRegistrationResponse:
    return PetRegistrationResponse(
        id=rec.id,
        tag_no=rec.tag_no,
        user_id=rec.user_id,
        barangay_id=rec.barangay_id,
        owner_full_name=rec.owner_full_name,
        pet_name=rec.pet_name,
        species=rec.species,
        breed=rec.breed,
        sex=rec.sex,
        reproductive_status=rec.reproductive_status,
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


async def _save_proof(tag_no: str, kind: str, upload: UploadFile | None) -> str | None:
    if upload is None or not upload.filename:
        return None
    ext = ALLOWED_PROOF_TYPES.get(upload.content_type or "")
    if not ext:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file type for {kind}. Allowed: JPG, PNG, WEBP, PDF.",
        )
    content = await upload.read()
    if len(content) > MAX_PDF_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File {kind} exceeds 10MB limit.",
        )
    dest_dir = UPLOADS_ROOT / tag_no
    dest_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"{kind}_{uuid4().hex}{ext}"
    (dest_dir / stored_name).write_bytes(content)
    return f"/uploads/pet_registrations/{tag_no}/{stored_name}"


@router.post("", response_model=PetRegistrationResponse, status_code=status.HTTP_201_CREATED)
def create_pet_registration(
    payload: PetRegistrationCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PetRegistrationResponse:
    tag_no = _generate_tag_no(db)
    data = payload.model_dump()

    rec = PetRegistration(
        tag_no=tag_no,
        user_id=current_user.id,
        barangay_id=current_user.barangay_id,
        owner_full_name=data["owner_full_name"].strip(),
        pet_name=data["pet_name"].strip(),
        species=data["species"].strip(),
        breed=(data.get("breed") or "").strip(),
        sex=(data.get("sex") or "Male").strip(),
        reproductive_status=(data.get("reproductive_status") or "Intact").strip(),
        status="submitted",
        payload=data.get("payload") or {},
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return _to_response(rec)


@router.post("/upload", response_model=PetRegistrationResponse, status_code=status.HTTP_201_CREATED)
async def create_pet_registration_with_files(
    owner_last_name: str = Form(...),
    owner_first_name: str = Form(...),
    owner_middle_name: str = Form(""),
    owner_suffix: str = Form(""),
    owner_contact: str = Form(""),
    owner_email: str = Form(""),
    owner_address: str = Form(""),
    pet_name: str = Form(...),
    species: str = Form(...),
    breed: str = Form(""),
    sex: str = Form("Male"),
    reproductive_status: str = Form("Intact"),
    reg_proof: UploadFile | None = File(None),
    vax_proof: UploadFile | None = File(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PetRegistrationResponse:
    tag_no = _generate_tag_no(db)
    owner_full = " ".join(
        x.strip()
        for x in [owner_first_name, owner_middle_name, owner_last_name, owner_suffix]
        if x and x.strip()
    )
    extra_payload = {
        "owner_contact": owner_contact.strip(),
        "owner_email": owner_email.strip(),
        "owner_address": owner_address.strip(),
    }

    reg_proof_url = await _save_proof(tag_no, "reg_proof", reg_proof)
    vax_proof_url = await _save_proof(tag_no, "vax_proof", vax_proof)
    if reg_proof_url:
        extra_payload["reg_proof_url"] = reg_proof_url
    if vax_proof_url:
        extra_payload["vax_proof_url"] = vax_proof_url

    rec = PetRegistration(
        tag_no=tag_no,
        user_id=current_user.id,
        barangay_id=current_user.barangay_id,
        owner_full_name=owner_full,
        pet_name=pet_name.strip(),
        species=species.strip(),
        breed=breed.strip(),
        sex=sex.strip(),
        reproductive_status=reproductive_status.strip(),
        status="submitted",
        payload=extra_payload,
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return _to_response(rec)


@router.get("/me", response_model=PetRegistrationListResponse)
def list_my_pet_registrations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PetRegistrationListResponse:
    rows = (
        db.query(PetRegistration)
        .filter(PetRegistration.user_id == current_user.id)
        .order_by(PetRegistration.submitted_at.desc())
        .all()
    )
    return PetRegistrationListResponse(
        items=[_to_response(r) for r in rows],
        claimed_count=sum(1 for r in rows if r.status in ("claimed", "approved")),
        active_count=sum(1 for r in rows if r.status not in ("claimed", "approved", "cancelled")),
    )


@router.get("/{tag_no}", response_model=PetRegistrationResponse)
def get_pet_registration(
    tag_no: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PetRegistrationResponse:
    rec = db.query(PetRegistration).filter(PetRegistration.tag_no == tag_no).first()
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pet registration not found.")
    if rec.user_id != current_user.id and current_user.role not in ("admin", "official", "staff"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    return _to_response(rec)


@router.patch("/{tag_no}/cancel", response_model=PetRegistrationResponse)
def cancel_pet_registration(
    tag_no: str,
    payload: PetRegistrationCancelPayload,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PetRegistrationResponse:
    rec = (
        db.query(PetRegistration)
        .filter(PetRegistration.tag_no == tag_no, PetRegistration.user_id == current_user.id)
        .first()
    )
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pet registration not found.")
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


@router.patch("/{tag_no}/status", response_model=PetRegistrationResponse)
def patch_pet_registration_status(
    tag_no: str,
    payload: PetRegistrationStatusPatch,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PetRegistrationResponse:
    if current_user.role not in ("admin", "official", "staff"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Officials only.")
    rec = db.query(PetRegistration).filter(PetRegistration.tag_no == tag_no).first()
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pet registration not found.")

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


@router.post("/{tag_no}/soft-copy", response_model=PetRegistrationResponse)
async def upload_pet_soft_copy_pdf(
    tag_no: str,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PetRegistrationResponse:
    if current_user.role not in ("admin", "official", "staff"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Officials only.")
    rec = db.query(PetRegistration).filter(PetRegistration.tag_no == tag_no).first()
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pet registration not found.")
    if file.content_type != "application/pdf":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Soft copy must be a PDF file.")

    content = await file.read()
    if len(content) > MAX_PDF_BYTES:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="PDF exceeds 10MB limit.")

    dest_dir = UPLOADS_ROOT / tag_no / "soft_copy"
    dest_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"soft_copy_{uuid4().hex}.pdf"
    (dest_dir / stored_name).write_bytes(content)

    rec.soft_copy_url = f"/uploads/pet_registrations/{tag_no}/soft_copy/{stored_name}"
    rec.soft_copy_filename = file.filename or f"{tag_no}.pdf"
    if not rec.claimed_at:
        rec.claimed_at = datetime.now(timezone.utc)
    if rec.status not in ("claimed", "approved"):
        rec.status = "claimed"

    db.add(rec)
    db.commit()
    db.refresh(rec)
    return _to_response(rec)


@router.delete("/{tag_no}", status_code=status.HTTP_204_NO_CONTENT)
def delete_pet_registration(
    tag_no: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> None:
    rec = (
        db.query(PetRegistration)
        .filter(PetRegistration.tag_no == tag_no, PetRegistration.user_id == current_user.id)
        .first()
    )
    if not rec:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pet registration not found.")
    if rec.status in ("claimed", "approved"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Claimed registrations cannot be deleted.",
        )
    db.delete(rec)
    db.commit()