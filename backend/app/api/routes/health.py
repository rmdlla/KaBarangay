from datetime import date, datetime, timezone
import json
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.auth import User
from app.models.health import (
    AyudaApplication,
    AyudaSchedule,
    Medicine,
    MedicineRequest,
    ResidentEligibility,
)
from app.schemas.health import (
    AyudaApplicationCreateIn,
    AyudaApplicationOut,
    AyudaMeOut,
    AyudaScheduleOut,
    MedicineOut,
    MedicineRequestListOut,
    MedicineRequestOut,
    ResidentEligibilityOut,
)

router = APIRouter(prefix="/health", tags=["health-welfare"])

UPLOADS_ROOT = Path("uploads/health")
MAX_FILE_BYTES = 5 * 1024 * 1024

ALLOWED_DOC_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "application/pdf": ".pdf",
}


def _generate_ref_code(db: Session, prefix: str, model_cls) -> str:
    year = datetime.now(timezone.utc).year
    for _ in range(20):
        suffix = uuid4().int % 10000
        code = f"{prefix}-{year}-{suffix:04d}"
        exists = db.query(model_cls.id).filter(model_cls.reference_code == code).first()
        if not exists:
            return code
    return f"{prefix}-{year}-{uuid4().hex[:6].upper()}"


async def _save_upload(upload: UploadFile, subdir: str) -> str:
    ext = ALLOWED_DOC_TYPES.get(upload.content_type or "")
    if not ext:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file type. Allowed: JPG, PNG, WEBP, PDF.",
        )
    content = await upload.read()
    if len(content) > MAX_FILE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Each uploaded file must be 5MB or less.",
        )
    dest_dir = UPLOADS_ROOT / subdir
    dest_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"{uuid4().hex}{ext}"
    (dest_dir / stored_name).write_bytes(content)
    return f"/uploads/health/{subdir}/{stored_name}"


def _parse_docs(raw: str | None) -> list[str]:
    if not raw:
        return []
    try:
        parsed = json.loads(raw)
        return parsed if isinstance(parsed, list) else []
    except Exception:
        return []


@router.get("/medicines", response_model=list[MedicineOut])
def list_medicines(
    category: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[MedicineOut]:
    query = db.query(Medicine).filter(
        Medicine.barangay_id == current_user.barangay_id,
        Medicine.is_active.is_(True),
    )
    if category:
        query = query.filter(Medicine.category == category)
    rows = query.order_by(Medicine.name.asc()).all()
    return [MedicineOut.model_validate(r) for r in rows]


@router.get("/medicine-requests/me", response_model=MedicineRequestListOut)
def list_my_medicine_requests(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MedicineRequestListOut:
    rows = (
        db.query(MedicineRequest, Medicine.name)
        .join(Medicine, Medicine.id == MedicineRequest.medicine_id)
        .filter(
            MedicineRequest.user_id == current_user.id,
            MedicineRequest.barangay_id == current_user.barangay_id,
        )
        .order_by(MedicineRequest.submitted_at.desc())
        .all()
    )
    items = [
        MedicineRequestOut(
            id=req.id,
            reference_code=req.reference_code,
            medicine_id=req.medicine_id,
            medicine_name=med_name,
            qty_requested=req.qty_requested,
            pickup_date=req.pickup_date,
            prescription_path=req.prescription_path,
            status=req.status,
            remarks=req.remarks,
            submitted_at=req.submitted_at,
            claimed_at=req.claimed_at,
        )
        for req, med_name in rows
    ]
    return MedicineRequestListOut(items=items)


@router.post("/medicine-requests", response_model=MedicineRequestOut, status_code=status.HTTP_201_CREATED)
async def create_medicine_request(
    medicine_id: int = Form(...),
    qty_requested: int = Form(..., ge=1, le=30),
    pickup_date: date = Form(...),
    prescription: UploadFile | None = File(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MedicineRequestOut:
    med = (
        db.query(Medicine)
        .filter(
            Medicine.id == medicine_id,
            Medicine.barangay_id == current_user.barangay_id,
            Medicine.is_active.is_(True),
        )
        .first()
    )
    if not med:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Medicine not found.")
    if med.stock_qty <= 0 or med.stock_qty < qty_requested:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Insufficient medicine stock.")

    rx_path: str | None = None
    if prescription and prescription.filename:
        rx_path = await _save_upload(prescription, f"prescriptions/{current_user.id}")
    elif med.requires_prescription:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Prescription file is required for this medicine.",
        )

    req = MedicineRequest(
        reference_code=_generate_ref_code(db, "MED", MedicineRequest),
        barangay_id=current_user.barangay_id,
        user_id=current_user.id,
        medicine_id=med.id,
        qty_requested=qty_requested,
        pickup_date=pickup_date,
        prescription_path=rx_path,
        status="submitted",
    )
    db.add(req)
    db.commit()
    db.refresh(req)

    return MedicineRequestOut(
        id=req.id,
        reference_code=req.reference_code,
        medicine_id=req.medicine_id,
        medicine_name=med.name,
        qty_requested=req.qty_requested,
        pickup_date=req.pickup_date,
        prescription_path=req.prescription_path,
        status=req.status,
        remarks=req.remarks,
        submitted_at=req.submitted_at,
        claimed_at=req.claimed_at,
    )


@router.get("/ayuda/schedules", response_model=list[AyudaScheduleOut])
def list_ayuda_schedules(
    program: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[AyudaScheduleOut]:
    query = db.query(AyudaSchedule).filter(AyudaSchedule.barangay_id == current_user.barangay_id)
    if program:
        query = query.filter(AyudaSchedule.program == program)
    rows = query.order_by(AyudaSchedule.date.asc()).all()
    return [AyudaScheduleOut.model_validate(r) for r in rows]


@router.get("/ayuda/me", response_model=AyudaMeOut)
def get_my_ayuda(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AyudaMeOut:
    elig_rows = (
        db.query(ResidentEligibility)
        .filter(
            ResidentEligibility.user_id == current_user.id,
            ResidentEligibility.barangay_id == current_user.barangay_id,
        )
        .order_by(ResidentEligibility.program.asc())
        .all()
    )
    app_rows = (
        db.query(AyudaApplication)
        .filter(
            AyudaApplication.user_id == current_user.id,
            AyudaApplication.barangay_id == current_user.barangay_id,
        )
        .order_by(AyudaApplication.submitted_at.desc())
        .all()
    )

    return AyudaMeOut(
        eligibility=[ResidentEligibilityOut.model_validate(r) for r in elig_rows],
        applications=[
            AyudaApplicationOut(
                id=a.id,
                reference_code=a.reference_code,
                assistance_type=a.assistance_type,
                estimated_amount=float(a.estimated_amount) if a.estimated_amount is not None else None,
                reason=a.reason,
                documents=_parse_docs(a.documents_json),
                status=a.status,
                submitted_at=a.submitted_at,
                released_at=a.released_at,
            )
            for a in app_rows
        ],
    )


@router.post("/ayuda/applications", response_model=AyudaApplicationOut, status_code=status.HTTP_201_CREATED)
def create_ayuda_application(
    payload: AyudaApplicationCreateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AyudaApplicationOut:
    app_row = AyudaApplication(
        reference_code=_generate_ref_code(db, "AYD", AyudaApplication),
        barangay_id=current_user.barangay_id,
        user_id=current_user.id,
        assistance_type=payload.assistance_type.strip(),
        estimated_amount=payload.estimated_amount,
        reason=payload.reason.strip(),
        documents_json=json.dumps([]),
        status="submitted",
    )
    db.add(app_row)
    db.commit()
    db.refresh(app_row)

    return AyudaApplicationOut(
        id=app_row.id,
        reference_code=app_row.reference_code,
        assistance_type=app_row.assistance_type,
        estimated_amount=float(app_row.estimated_amount) if app_row.estimated_amount is not None else None,
        reason=app_row.reason,
        documents=[],
        status=app_row.status,
        submitted_at=app_row.submitted_at,
        released_at=app_row.released_at,
    )