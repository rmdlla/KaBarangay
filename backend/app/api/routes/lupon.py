from datetime import datetime, timezone
from random import randint

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.auth import User
from app.models.lupon import LuponCase
from app.schemas.lupon import (
    LuponCancel,
    LuponCreate,
    LuponOut,
    LuponResolve,
    LuponSchedule,
)

router = APIRouter(prefix="/lupon", tags=["lupon"])

OFFICIAL_ROLES = {
    "official",
    "officials",
    "admin",
    "super_admin",
    "barangay_admin",
    "captain",
    "punong_barangay",
    "secretary",
    "lupon",
    "lupon_secretary",
    "staff",
}


def _require_official(current_user: User = Depends(get_current_user)) -> User:
    role = str(getattr(current_user, "role", "") or "").strip().lower()
    if role not in OFFICIAL_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Official or Lupon access required.",
        )
    return current_user


def _generate_reference_code(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    for _ in range(10):
        code = f"LPN-{year}-{randint(1000, 9999)}"
        exists = db.scalar(select(LuponCase.id).where(LuponCase.reference_code == code))
        if not exists:
            return code
    return f"LPN-{year}-{int(datetime.now(timezone.utc).timestamp()) % 100000:05d}"


@router.post("", response_model=LuponOut, status_code=status.HTTP_201_CREATED)
def create_lupon_case(
    payload: LuponCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> LuponCase:
    case = LuponCase(
        reference_code=_generate_reference_code(db),
        barangay_id=current_user.barangay_id,
        complainant_id=current_user.id,
        respondent_name=payload.respondent_name.strip(),
        respondent_contact=(payload.respondent_contact or "").strip() or None,
        respondent_address=payload.respondent_address.strip(),
        category=payload.category.strip(),
        incident_date=payload.incident_date,
        incident_location=payload.incident_location.strip(),
        latitude=payload.latitude,
        longitude=payload.longitude,
        narrative=payload.narrative.strip(),
        evidence_name=(payload.evidence_name or "").strip() or None,
        evidence_url=(payload.evidence_url or "").strip() or None,
        status="filed",
    )
    db.add(case)
    db.commit()
    db.refresh(case)
    return case


@router.get("/me", response_model=list[LuponOut])
def list_my_lupon_cases(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[LuponCase]:
    stmt = (
        select(LuponCase)
        .where(
            LuponCase.complainant_id == current_user.id,
            LuponCase.barangay_id == current_user.barangay_id,
        )
        .order_by(LuponCase.created_at.desc())
    )
    return list(db.scalars(stmt).all())


@router.patch("/{case_id}/cancel", response_model=LuponOut)
def cancel_lupon_case(
    case_id: int,
    payload: LuponCancel,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> LuponCase:
    case = db.get(LuponCase, case_id)
    if not case or case.barangay_id != current_user.barangay_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lupon case not found.")
    if case.complainant_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not allowed to cancel this case.")
    if case.status not in {"filed", "scheduled", "mediation"}:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Cannot cancel case with status '{case.status}'.",
        )

    case.status = "cancelled"
    case.cancel_reason = payload.reason.strip()
    case.cancel_details = (payload.details or "").strip() or None
    case.resolved_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(case)
    return case


@router.get("", response_model=list[LuponOut])
def list_barangay_lupon_cases(
    db: Session = Depends(get_db),
    current_user: User = Depends(_require_official),
) -> list[LuponCase]:
    stmt = (
        select(LuponCase)
        .where(LuponCase.barangay_id == current_user.barangay_id)
        .order_by(LuponCase.created_at.desc())
    )
    return list(db.scalars(stmt).all())


@router.patch("/{case_id}/schedule", response_model=LuponOut)
def schedule_lupon_case(
    case_id: int,
    payload: LuponSchedule,
    db: Session = Depends(get_db),
    current_user: User = Depends(_require_official),
) -> LuponCase:
    case = db.get(LuponCase, case_id)
    if not case or case.barangay_id != current_user.barangay_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lupon case not found.")
    if case.status == "cancelled":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Cancelled cases cannot be scheduled.")

    case.hearing_schedule = payload.hearing_schedule.strip()
    case.hearing_venue = payload.hearing_venue.strip()
    case.status = payload.status
    db.commit()
    db.refresh(case)
    return case


@router.patch("/{case_id}/resolve", response_model=LuponOut)
def resolve_lupon_case(
    case_id: int,
    payload: LuponResolve,
    db: Session = Depends(get_db),
    current_user: User = Depends(_require_official),
) -> LuponCase:
    case = db.get(LuponCase, case_id)
    if not case or case.barangay_id != current_user.barangay_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lupon case not found.")
    if case.status == "cancelled":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Cancelled cases cannot be resolved.")

    case.status = payload.status
    case.settlement_summary = (payload.settlement_summary or "").strip() or None
    case.settlement_doc_url = (payload.settlement_doc_url or "").strip() or None
    case.resolved_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(case)
    return case