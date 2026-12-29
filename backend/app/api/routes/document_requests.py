from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.auth import User
from app.models.document_request import DocumentRequest, DocumentRequestFile
from app.schemas.document_request import (
    DocumentRequestCancelPayload,
    DocumentRequestCreate,
    DocumentRequestListResponse,
    DocumentRequestResponse,
    DocumentRequestStatusPatch,
)

router = APIRouter(prefix="/document-requests", tags=["document-requests"])

UPLOADS_ROOT = Path("uploads/document_requests")
MAX_FILE_BYTES = 5 * 1024 * 1024
ALLOWED_FILE_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "application/pdf": ".pdf",
}

DOC_META: dict[str, tuple[str, Decimal, int]] = {
    "clearance": ("Request for Barangay Clearance", Decimal("50.00"), 2),
    "barangay-id": ("Barangay ID", Decimal("50.00"), 1),
    "cedula": ("Cedula (Community Tax Certificate)", Decimal("5.00"), 0),
    "indigency": ("Certificate of Indigency", Decimal("0.00"), 0),
    "residency": ("Certificate of Residency", Decimal("50.00"), 1),
    "jobseeker": ("First-Time Jobseeker Certification", Decimal("0.00"), 0),
    "business-permit": ("Business Clearance / Permit", Decimal("100.00"), 2),
    "building-permit": ("Building / Renovation / Fencing", Decimal("150.00"), 3),
    "excavation-permit": ("Excavation / Utility Works", Decimal("150.00"), 3),
    "event-permit": ("Event / Sound System Permit", Decimal("100.00"), 2),
    "hauling-permit": ("Hauling / Transport Permit", Decimal("100.00"), 2),
}


def _add_working_days(start: date, days: int) -> date:
    current = start
    added = 0
    while added < days:
        current += timedelta(days=1)
        if current.weekday() < 5:
            added += 1
    return current


def _generate_reference_code(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    for _ in range(20):
        suffix = uuid4().int % 10000
        code = f"REQ-{year}-{suffix:04d}"
        exists = db.query(DocumentRequest.id).filter(DocumentRequest.reference_code == code).first()
        if not exists:
            return code
    return f"REQ-{year}-{uuid4().hex[:6].upper()}"


def _compute_unit_fee(document_type: str, extra_payload: dict | None) -> Decimal:
    if document_type == "cedula" and extra_payload:
        basic = Decimal(str(extra_payload.get("ctc_basic", 5)))
        gross = max(Decimal("0"), Decimal(str(extra_payload.get("ctc_gross", 0))))
        salaries = max(Decimal("0"), Decimal(str(extra_payload.get("ctc_salaries", 0))))
        interest = max(Decimal("0"), Decimal(str(extra_payload.get("ctc_interest", 0))))
        additional = min(Decimal("5000.00"), Decimal(int((gross + salaries) // Decimal("1000"))))
        return basic + additional + interest
    meta = DOC_META.get(document_type)
    return meta[1] if meta else Decimal("0.00")


def _to_response(req: DocumentRequest) -> DocumentRequestResponse:
    meta = DOC_META.get(req.document_type)
    title = meta[0] if meta else req.document_type
    return DocumentRequestResponse(
        id=req.id,
        reference_code=req.reference_code,
        user_id=req.user_id,
        barangay_id=req.barangay_id,
        document_type=req.document_type,
        title=title,
        copies=req.copies,
        unit_fee=req.unit_fee,
        total_fee=req.total_fee,
        payment_mode=req.payment_mode,
        full_name=req.full_name,
        mobile_number=req.mobile_number,
        address=req.address,
        purpose=req.purpose,
        status=req.status,
        cancel_reason=req.cancel_reason,
        cancelled_at=req.cancelled_at,
        sms_alert=req.sms_alert,
        target_release_date=req.target_release_date,
        submitted_at=req.submitted_at,
        verified_at=req.verified_at,
        signed_at=req.signed_at,
        ready_at=req.ready_at,
        released_at=req.released_at,
        files=req.files,
    )


async def _save_upload(
    db: Session,
    request_id: int,
    file_kind: str,
    upload: UploadFile | None,
) -> None:
    if upload is None or not upload.filename:
        return
    ext = ALLOWED_FILE_TYPES.get(upload.content_type or "")
    if not ext:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file type for {file_kind}. Allowed: JPG, PNG, WEBP, PDF.",
        )
    content = await upload.read()
    if len(content) > MAX_FILE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File {file_kind} exceeds 5MB limit.",
        )
    dest_dir = UPLOADS_ROOT / str(request_id)
    dest_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"{file_kind}_{uuid4().hex}{ext}"
    dest_path = dest_dir / stored_name
    dest_path.write_bytes(content)

    record = DocumentRequestFile(
        request_id=request_id,
        file_kind=file_kind,
        storage_path=f"/uploads/document_requests/{request_id}/{stored_name}",
        original_filename=upload.filename,
        content_type=upload.content_type or "application/octet-stream",
        file_size=len(content),
    )
    db.add(record)


@router.post("", response_model=DocumentRequestResponse, status_code=status.HTTP_201_CREATED)
def create_document_request(
    payload: DocumentRequestCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentRequestResponse:
    if payload.document_type not in DOC_META:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid document type.")

    unit_fee = _compute_unit_fee(payload.document_type, payload.extra_payload)
    total_fee = unit_fee * Decimal(payload.copies)
    working_days = DOC_META[payload.document_type][2]
    target_date = _add_working_days(datetime.now(timezone.utc).date(), working_days)

    req = DocumentRequest(
        reference_code=_generate_reference_code(db),
        user_id=current_user.id,
        barangay_id=current_user.barangay_id,
        document_type=payload.document_type,
        copies=payload.copies,
        unit_fee=unit_fee,
        total_fee=total_fee,
        payment_mode="OTC_CASH",
        full_name=payload.full_name.strip(),
        mobile_number=payload.mobile_number.strip(),
        address=payload.address.strip(),
        purpose=payload.purpose.strip(),
        status="submitted",
        sms_alert=payload.sms_alert,
        extra_payload=payload.extra_payload or {},
        target_release_date=target_date,
    )
    db.add(req)
    db.commit()
    db.refresh(req)
    return _to_response(req)


@router.post("/upload", response_model=DocumentRequestResponse, status_code=status.HTTP_201_CREATED)
async def create_document_request_with_files(
    document_type: str = Form("clearance"),
    copies: int = Form(1),
    full_name: str = Form(...),
    mobile_number: str = Form(...),
    address: str = Form(...),
    purpose: str = Form(...),
    sms_alert: bool = Form(True),
    id_front: UploadFile | None = File(None),
    id_back: UploadFile | None = File(None),
    id_photo: UploadFile | None = File(None),
    supporting_doc: UploadFile | None = File(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentRequestResponse:
    if document_type not in DOC_META:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid document type.")
    if not 1 <= copies <= 5:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Copies must be between 1 and 5.")

    unit_fee = _compute_unit_fee(document_type, None)
    total_fee = unit_fee * Decimal(copies)
    working_days = DOC_META[document_type][2]
    target_date = _add_working_days(datetime.now(timezone.utc).date(), working_days)

    req = DocumentRequest(
        reference_code=_generate_reference_code(db),
        user_id=current_user.id,
        barangay_id=current_user.barangay_id,
        document_type=document_type,
        copies=copies,
        unit_fee=unit_fee,
        total_fee=total_fee,
        payment_mode="OTC_CASH",
        full_name=full_name.strip(),
        mobile_number=mobile_number.strip(),
        address=address.strip(),
        purpose=purpose.strip(),
        status="submitted",
        sms_alert=sms_alert,
        extra_payload={},
        target_release_date=target_date,
    )
    db.add(req)
    db.flush()

    await _save_upload(db, req.id, "id_front", id_front)
    await _save_upload(db, req.id, "id_back", id_back)
    await _save_upload(db, req.id, "id_photo", id_photo)
    await _save_upload(db, req.id, "supporting_doc", supporting_doc)

    db.commit()
    db.refresh(req)
    return _to_response(req)


@router.get("/me", response_model=DocumentRequestListResponse)
def list_my_document_requests(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentRequestListResponse:
    rows = (
        db.query(DocumentRequest)
        .filter(DocumentRequest.user_id == current_user.id)
        .order_by(DocumentRequest.submitted_at.desc())
        .all()
    )
    ready_count = sum(1 for r in rows if r.status == "ready_for_pickup")
    process_count = sum(1 for r in rows if r.status in ("submitted", "verified", "signed"))
    released_count = sum(1 for r in rows if r.status == "released")

    return DocumentRequestListResponse(
        items=[_to_response(r) for r in rows],
        ready_count=ready_count,
        process_count=process_count,
        released_count=released_count,
    )


@router.get("/{reference_code}", response_model=DocumentRequestResponse)
def get_document_request(
    reference_code: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentRequestResponse:
    req = (
        db.query(DocumentRequest)
        .filter(DocumentRequest.reference_code == reference_code)
        .first()
    )
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Request not found.")
    if req.user_id != current_user.id and current_user.role not in ("admin", "official", "staff"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied.")
    return _to_response(req)


@router.patch("/{reference_code}/cancel", response_model=DocumentRequestResponse)
def cancel_document_request(
    reference_code: str,
    payload: DocumentRequestCancelPayload,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentRequestResponse:
    req = (
        db.query(DocumentRequest)
        .filter(
            DocumentRequest.reference_code == reference_code,
            DocumentRequest.user_id == current_user.id,
        )
        .first()
    )
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Request not found.")

    if req.status in ("released", "cancelled"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot cancel a request that is already {req.status}.",
        )

    cleaned_reason = payload.reason.strip()
    if len(cleaned_reason) < 3:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cancellation reason must be at least 3 characters.",
        )

    req.status = "cancelled"
    req.cancel_reason = cleaned_reason
    req.cancelled_at = datetime.now(timezone.utc)

    db.add(req)
    db.commit()
    db.refresh(req)
    return _to_response(req)


@router.patch("/{reference_code}/status", response_model=DocumentRequestResponse)
def patch_document_request_status(
    reference_code: str,
    payload: DocumentRequestStatusPatch,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentRequestResponse:
    if current_user.role not in ("admin", "official", "staff"):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Officials only.")

    req = (
        db.query(DocumentRequest)
        .filter(DocumentRequest.reference_code == reference_code)
        .first()
    )
    if not req:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Request not found.")

    now = datetime.now(timezone.utc)
    req.status = payload.status
    if payload.status == "verified" and not req.verified_at:
        req.verified_at = now
    elif payload.status == "signed" and not req.signed_at:
        req.signed_at = now
    elif payload.status == "ready_for_pickup" and not req.ready_at:
        req.ready_at = now
    elif payload.status == "released" and not req.released_at:
        req.released_at = now

    db.add(req)
    db.commit()
    db.refresh(req)
    return _to_response(req)