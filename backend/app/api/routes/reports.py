from datetime import datetime, timedelta, timezone
from math import atan2, cos, radians, sin, sqrt
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.auth import User
from app.models.report import IncidentConfirmation, IncidentPhoto, IncidentReport, OfficialLocation
from app.schemas.report import (
    IncidentCancelIn,
    IncidentReportListOut,
    IncidentReportOut,
    IncidentVerifyIn,
    PatrolUnitOut,
    PublicIncidentOut,
    UpvoteResponse,
)

router = APIRouter(prefix="/incidents", tags=["incidents"])

UPLOADS_ROOT = Path("uploads/incidents")
MAX_PHOTOS = 3
MAX_FILE_BYTES = 5 * 1024 * 1024
MAX_OPEN_REPORTS = 3
MAX_REOPEN_COUNT = 2
STALE_PATROL_MINUTES = 15

ALLOWED_IMAGE_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}

CATEGORY_META: dict[str, tuple[str, str, int]] = {
    "infrastructure": ("Infrastructure & Roads", "Brgy. Engineering / Infra", 48),
    "peace": ("Peace & Order / Safety", "Brgy. Tanod / Lupon", 24),
    "cleanliness": ("Cleanliness & Environment", "Sanitation Committee", 24),
    "hazard": ("Public Hazard / Emergency", "BDRRMC / Quick Response", 48),
    "health": ("Stray Animals / Health", "Health Committee", 48),
}

ACTIVE_STATUSES = ("submitted", "acknowledged", "assigned", "in_progress", "resolved")


def _mask_name(full_name: str | None) -> str:
    text = (full_name or "").strip()
    if not text:
        return "Resident"
    masked: list[str] = []
    for word in text.split():
        n = len(word)
        if n <= 1:
            masked.append("*")
        elif n == 2:
            masked.append(f"{word[0]}*")
        else:
            masked.append(f"{word[0]}{'*' * (n - 2)}{word[-1]}")
    return " ".join(masked)


def _generate_reference_code(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    for _ in range(20):
        suffix = uuid4().int % 10000
        code = f"INC-{year}-{suffix:04d}"
        exists = db.query(IncidentReport.id).filter(IncidentReport.reference_code == code).first()
        if not exists:
            return code
    return f"INC-{year}-{uuid4().hex[:6].upper()}"


def _haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> int:
    r = 6371000.0
    dlat = radians(lat2 - lat1)
    dlon = radians(lon2 - lon1)
    a = sin(dlat / 2) ** 2 + cos(radians(lat1)) * cos(radians(lat2)) * sin(dlon / 2) ** 2
    c = 2 * atan2(sqrt(a), sqrt(1 - a))
    return int(round(r * c))


def _auto_confirm_due_reports(db: Session, barangay_id: int) -> None:
    now = datetime.now(timezone.utc)
    due_rows = (
        db.query(IncidentReport)
        .filter(
            IncidentReport.barangay_id == barangay_id,
            IncidentReport.status == "resolved",
            IncidentReport.auto_confirm_at.isnot(None),
            IncidentReport.auto_confirm_at <= now,
        )
        .all()
    )
    if not due_rows:
        return
    for row in due_rows:
        row.status = "closed"
        row.closed_at = now
        row.auto_confirmed = True
        db.add(row)
    db.commit()


async def _save_photo(db: Session, report_id: int, upload: UploadFile) -> None:
    ext = ALLOWED_IMAGE_TYPES.get(upload.content_type or "")
    if not ext:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported photo type. Allowed: JPG, PNG, WEBP.",
        )
    content = await upload.read()
    if len(content) > MAX_FILE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Each evidence photo must be 5MB or less.",
        )
    dest_dir = UPLOADS_ROOT / str(report_id)
    dest_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"evidence_{uuid4().hex}{ext}"
    (dest_dir / stored_name).write_bytes(content)

    db.add(
        IncidentPhoto(
            report_id=report_id,
            storage_path=f"/uploads/incidents/{report_id}/{stored_name}",
            original_filename=upload.filename or stored_name,
            content_type=upload.content_type or "image/jpeg",
            file_size=len(content),
        )
    )


@router.post("", response_model=IncidentReportOut, status_code=status.HTTP_201_CREATED)
async def create_incident_report(
    category: str = Form(...),
    title: str = Form(...),
    description: str = Form(...),
    urgency: str = Form("Medium"),
    purok: str = Form(...),
    landmark: str = Form(...),
    latitude: float | None = Form(None),
    longitude: float | None = Form(None),
    observed_at: datetime | None = Form(None),
    is_anonymous: bool = Form(False),
    reporter_name: str | None = Form(None),
    mobile_number: str | None = Form(None),
    photos: list[UploadFile] = File(default=[]),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> IncidentReportOut:
    if category not in CATEGORY_META:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid incident category.")
    if urgency not in ("Low", "Medium", "High"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid urgency level.")
    if len(photos) > MAX_PHOTOS:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Maximum of 3 evidence photos.")

    _auto_confirm_due_reports(db, current_user.barangay_id)

    open_count = (
        db.query(func.count(IncidentReport.id))
        .filter(
            IncidentReport.user_id == current_user.id,
            IncidentReport.status.in_(ACTIVE_STATUSES),
        )
        .scalar()
        or 0
    )
    if open_count >= MAX_OPEN_REPORTS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You have reached the limit of 3 active incident reports.",
        )

    _, assigned_unit, default_hours = CATEGORY_META[category]
    auto_hours = 24 if urgency == "Low" else default_hours

    default_name = (
        " ".join(
            p for p in [current_user.first_name, current_user.middle_name, current_user.last_name] if p
        ).strip()
        or "Resident"
    )

    report = IncidentReport(
        reference_code=_generate_reference_code(db),
        user_id=current_user.id,
        barangay_id=current_user.barangay_id,
        category=category,
        title=title.strip(),
        description=description.strip(),
        urgency=urgency,
        purok=purok.strip(),
        landmark=landmark.strip(),
        latitude=latitude,
        longitude=longitude,
        observed_at=observed_at,
        is_anonymous=is_anonymous,
        reporter_name=(reporter_name or default_name).strip(),
        mobile_number=(mobile_number or getattr(current_user, "mobile_number", "") or "").strip(),
        status="submitted",
        assigned_unit=assigned_unit,
        auto_confirm_hours=auto_hours,
    )
    db.add(report)
    db.flush()

    for upload in photos:
        if upload and upload.filename:
            await _save_photo(db, report.id, upload)

    db.commit()
    db.refresh(report)
    return IncidentReportOut.model_validate(report)


@router.get("/me", response_model=IncidentReportListOut)
def list_my_incident_reports(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> IncidentReportListOut:
    _auto_confirm_due_reports(db, current_user.barangay_id)

    rows = (
        db.query(IncidentReport)
        .filter(IncidentReport.user_id == current_user.id)
        .order_by(IncidentReport.submitted_at.desc())
        .all()
    )
    active_count = sum(1 for r in rows if r.status in ACTIVE_STATUSES)
    in_progress_count = sum(1 for r in rows if r.status in ("acknowledged", "assigned", "in_progress"))
    resolved_count = sum(1 for r in rows if r.status in ("resolved", "closed"))

    return IncidentReportListOut(
        items=[IncidentReportOut.model_validate(r) for r in rows],
        active_count=active_count,
        in_progress_count=in_progress_count,
        resolved_count=resolved_count,
    )


@router.get("/public", response_model=list[PublicIncidentOut])
def list_public_incidents(
    purok: str | None = Query(default=None),
    category: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[PublicIncidentOut]:
    _auto_confirm_due_reports(db, current_user.barangay_id)

    query = db.query(IncidentReport).filter(
        IncidentReport.barangay_id == current_user.barangay_id,
        IncidentReport.status != "cancelled",
    )
    if purok:
        query = query.filter(IncidentReport.purok == purok)
    if category:
        query = query.filter(IncidentReport.category == category)

    rows = query.order_by(IncidentReport.submitted_at.desc()).all()
    user_confirmed_ids = {
        r.report_id
        for r in db.query(IncidentConfirmation.report_id)
        .filter(IncidentConfirmation.user_id == current_user.id)
        .all()
    }

    counts_raw = (
        db.query(IncidentConfirmation.report_id, func.count(IncidentConfirmation.id))
        .group_by(IncidentConfirmation.report_id)
        .all()
    )
    counts_map = {report_id: cnt for report_id, cnt in counts_raw}

    return [
        PublicIncidentOut(
            id=r.id,
            reference_code=r.reference_code,
            category=r.category,
            title=r.title,
            description=r.description,
            urgency=r.urgency,
            purok=r.purok,
            landmark=r.landmark,
            latitude=r.latitude,
            longitude=r.longitude,
            status=r.status,
            assigned_unit=r.assigned_unit,
            resolution_note=r.resolution_note,
            resolution_photo_url=r.resolution_photo_url,
            submitted_at=r.submitted_at,
            reporter_display="Anonymous Resident" if r.is_anonymous else _mask_name(r.reporter_name),
            confirmations_count=counts_map.get(r.id, 0),
            confirmed_by_me=r.id in user_confirmed_ids,
        )
        for r in rows
    ]


@router.post("/{reference_code}/upvote", response_model=UpvoteResponse)
def toggle_incident_upvote(
    reference_code: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UpvoteResponse:
    report = (
        db.query(IncidentReport)
        .filter(
            IncidentReport.reference_code == reference_code,
            IncidentReport.barangay_id == current_user.barangay_id,
            IncidentReport.status != "cancelled",
        )
        .first()
    )
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Public incident not found.")

    existing = (
        db.query(IncidentConfirmation)
        .filter(
            IncidentConfirmation.report_id == report.id,
            IncidentConfirmation.user_id == current_user.id,
        )
        .first()
    )
    if existing:
        db.delete(existing)
        confirmed_by_me = False
    else:
        db.add(IncidentConfirmation(report_id=report.id, user_id=current_user.id))
        confirmed_by_me = True

    db.commit()

    total = (
        db.query(func.count(IncidentConfirmation.id))
        .filter(IncidentConfirmation.report_id == report.id)
        .scalar()
        or 0
    )
    return UpvoteResponse(
        reference_code=report.reference_code,
        confirmations_count=total,
        confirmed_by_me=confirmed_by_me,
    )


@router.patch("/{reference_code}/cancel", response_model=IncidentReportOut)
def cancel_incident_report(
    reference_code: str,
    payload: IncidentCancelIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> IncidentReportOut:
    report = (
        db.query(IncidentReport)
        .filter(
            IncidentReport.reference_code == reference_code,
            IncidentReport.user_id == current_user.id,
        )
        .first()
    )
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Incident report not found.")
    if report.status != "submitted":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only submitted reports can be cancelled by the resident.",
        )

    report.status = "cancelled"
    report.cancel_reason = payload.reason.strip()
    report.cancelled_at = datetime.now(timezone.utc)
    db.add(report)
    db.commit()
    db.refresh(report)
    return IncidentReportOut.model_validate(report)


@router.patch("/{reference_code}/verify", response_model=IncidentReportOut)
def verify_resolved_incident(
    reference_code: str,
    payload: IncidentVerifyIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> IncidentReportOut:
    report = (
        db.query(IncidentReport)
        .filter(
            IncidentReport.reference_code == reference_code,
            IncidentReport.user_id == current_user.id,
        )
        .first()
    )
    if not report:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Incident report not found.")
    if report.status != "resolved":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only resolved reports can be verified.",
        )

    now = datetime.now(timezone.utc)
    if payload.action == "confirm":
        report.status = "closed"
        report.closed_at = now
        report.auto_confirm_at = None
        report.auto_confirmed = False
        report.rating = payload.rating
        report.feedback_note = payload.feedback_note.strip() if payload.feedback_note else None
    else:
        if report.reopen_count >= MAX_REOPEN_COUNT:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Maximum re-open limit reached. Escalated for review.",
            )
        report.reopen_count += 1
        report.status = "in_progress"
        report.in_progress_at = now
        report.auto_confirm_at = None
        report.auto_confirmed = False

    db.add(report)
    db.commit()
    db.refresh(report)
    return IncidentReportOut.model_validate(report)


@router.get("/patrol/live", response_model=list[PatrolUnitOut])
def get_live_patrol_units(
    lat: float | None = Query(default=None),
    lng: float | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[PatrolUnitOut]:
    cutoff = datetime.now(timezone.utc) - timedelta(minutes=STALE_PATROL_MINUTES)
    units = (
        db.query(OfficialLocation)
        .filter(
            OfficialLocation.barangay_id == current_user.barangay_id,
            OfficialLocation.is_on_duty.is_(True),
            OfficialLocation.updated_at >= cutoff,
        )
        .all()
    )

    items: list[PatrolUnitOut] = []
    for u in units:
        dist = _haversine_meters(lat, lng, u.latitude, u.longitude) if (lat is not None and lng is not None) else None
        items.append(
            PatrolUnitOut(
                official_id=u.official_id,
                display_name=u.display_name,
                role_label=u.role_label,
                purok_area=u.purok_area,
                latitude=u.latitude,
                longitude=u.longitude,
                heading=u.heading,
                updated_at=u.updated_at,
                distance_meters=dist,
            )
        )

    if lat is not None and lng is not None:
        items.sort(key=lambda x: x.distance_meters if x.distance_meters is not None else 10**9)
    return items