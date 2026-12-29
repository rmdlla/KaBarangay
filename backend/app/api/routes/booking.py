from datetime import date, datetime, timezone
from typing import Literal
from uuid import uuid4
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.auth import User
from app.models.booking import BookingFacility, FacilityBooking

router = APIRouter(prefix="/bookings", tags=["bookings"])

OFFICIAL_ROLES = {"official", "admin", "captain", "secretary", "treasurer", "staff"}
CANCELLABLE_STATUSES = {"submitted", "reviewing", "approved"}


class FacilityCreateIn(BaseModel):
    name: str = Field(..., min_length=2, max_length=160)
    category: Literal["venue", "equipment"] = "venue"
    capacity_label: str | None = Field(default=None, max_length=120)
    fee_label: str | None = Field(default=None, max_length=160)
    total_units: int = Field(default=1, ge=1)
    is_active: bool = True


class FacilityOut(BaseModel):
    id: int
    barangay_id: int
    name: str
    category: str
    capacity_label: str | None
    fee_label: str | None
    total_units: int
    is_active: bool

    class Config:
        from_attributes = True


class BookingCreateIn(BaseModel):
    facility_id: int
    event_date: date
    time_slot: str = Field(..., min_length=3, max_length=80)
    quantity: int = Field(default=1, ge=1)
    purpose: str = Field(..., min_length=3)
    contact_number: str | None = Field(default=None, max_length=40)


class BookingStatusIn(BaseModel):
    status: Literal["submitted", "reviewing", "approved", "completed", "cancelled", "rejected"]


class BookingOut(BaseModel):
    id: int
    reference_code: str
    barangay_id: int
    facility_id: int
    facility_name: str
    facility_category: str
    resident_user_id: int
    event_date: date
    time_slot: str
    quantity: int
    purpose: str
    contact_number: str | None
    status: str
    qr_payload: str
    created_at: datetime


def _require_official(user: User) -> None:
    role = str(getattr(user, "role", "") or "").lower()
    is_admin = bool(getattr(user, "is_admin", False) or getattr(user, "is_official", False))
    if not is_admin and role not in OFFICIAL_ROLES:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Officials only")


def _require_barangay_id(user: User) -> int:
    barangay_id = getattr(user, "barangay_id", None)
    if barangay_id is None:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Missing barangay_id")
    return int(barangay_id)


def _generate_reference_code(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    for _ in range(20):
        suffix = uuid4().int % 10000
        code = f"BK-{year}-{suffix:04d}"
        exists = db.query(FacilityBooking.id).filter(FacilityBooking.reference_code == code).first()
        if not exists:
            return code
    return f"BK-{year}-{uuid4().hex[:6].upper()}"


def _to_booking_out(booking: FacilityBooking, facility: BookingFacility) -> BookingOut:
    return BookingOut(
        id=booking.id,
        reference_code=booking.reference_code,
        barangay_id=booking.barangay_id,
        facility_id=booking.facility_id,
        facility_name=facility.name,
        facility_category=facility.category,
        resident_user_id=booking.resident_user_id,
        event_date=booking.event_date,
        time_slot=booking.time_slot,
        quantity=booking.quantity,
        purpose=booking.purpose,
        contact_number=booking.contact_number,
        status=booking.status,
        qr_payload=booking.qr_payload,
        created_at=booking.created_at,
    )


@router.get("/facilities", response_model=list[FacilityOut])
def list_facilities(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[FacilityOut]:
    barangay_id = _require_barangay_id(current_user)
    return (
        db.query(BookingFacility)
        .filter(
            BookingFacility.barangay_id == barangay_id,
            BookingFacility.is_active.is_(True),
        )
        .order_by(BookingFacility.category.asc(), BookingFacility.name.asc())
        .all()
    )


@router.post("/facilities", response_model=FacilityOut, status_code=status.HTTP_201_CREATED)
def create_facility(
    payload: FacilityCreateIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> FacilityOut:
    _require_official(current_user)
    barangay_id = _require_barangay_id(current_user)

    facility = BookingFacility(
        barangay_id=barangay_id,
        name=payload.name.strip(),
        category=payload.category,
        capacity_label=payload.capacity_label.strip() if payload.capacity_label else None,
        fee_label=payload.fee_label.strip() if payload.fee_label else None,
        total_units=payload.total_units,
        is_active=payload.is_active,
        created_by=current_user.id,
    )
    db.add(facility)
    db.commit()
    db.refresh(facility)
    return FacilityOut.model_validate(facility)


@router.post("", response_model=BookingOut, status_code=status.HTTP_201_CREATED)
def create_booking(
    payload: BookingCreateIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> BookingOut:
    barangay_id = _require_barangay_id(current_user)

    facility = (
        db.query(BookingFacility)
        .filter(
            BookingFacility.id == payload.facility_id,
            BookingFacility.barangay_id == barangay_id,
            BookingFacility.is_active.is_(True),
        )
        .first()
    )
    if not facility:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Facility not found")

    if payload.quantity > facility.total_units:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Quantity exceeds available units")

    reference_code = _generate_reference_code(db)
    qr_payload = f"KB-BOOKING|{reference_code}|{barangay_id}|{facility.id}|{payload.event_date.isoformat()}"

    booking = FacilityBooking(
        reference_code=reference_code,
        barangay_id=barangay_id,
        facility_id=facility.id,
        resident_user_id=current_user.id,
        event_date=payload.event_date,
        time_slot=payload.time_slot.strip(),
        quantity=payload.quantity,
        purpose=payload.purpose.strip(),
        contact_number=payload.contact_number.strip() if payload.contact_number else None,
        status="submitted",
        qr_payload=qr_payload,
    )
    db.add(booking)
    db.commit()
    db.refresh(booking)
    return _to_booking_out(booking, facility)


@router.get("/me", response_model=list[BookingOut])
def list_my_bookings(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[BookingOut]:
    rows = (
        db.query(FacilityBooking, BookingFacility)
        .join(BookingFacility, FacilityBooking.facility_id == BookingFacility.id)
        .filter(FacilityBooking.resident_user_id == current_user.id)
        .order_by(FacilityBooking.created_at.desc())
        .all()
    )
    return [_to_booking_out(booking, facility) for booking, facility in rows]


@router.patch("/{booking_id}/cancel", response_model=BookingOut)
def cancel_my_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> BookingOut:
    row = (
        db.query(FacilityBooking, BookingFacility)
        .join(BookingFacility, FacilityBooking.facility_id == BookingFacility.id)
        .filter(
            FacilityBooking.id == booking_id,
            FacilityBooking.resident_user_id == current_user.id,
        )
        .first()
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found")

    booking, facility = row
    if booking.status not in CANCELLABLE_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot cancel booking with status '{booking.status}'",
        )

    booking.status = "cancelled"
    db.commit()
    db.refresh(booking)
    return _to_booking_out(booking, facility)


@router.patch("/{booking_id}/status", response_model=BookingOut)
def update_booking_status(
    booking_id: int,
    payload: BookingStatusIn,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> BookingOut:
    _require_official(current_user)
    barangay_id = _require_barangay_id(current_user)

    row = (
        db.query(FacilityBooking, BookingFacility)
        .join(BookingFacility, FacilityBooking.facility_id == BookingFacility.id)
        .filter(
            FacilityBooking.id == booking_id,
            FacilityBooking.barangay_id == barangay_id,
        )
        .first()
    )
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found")

    booking, facility = row
    booking.status = payload.status
    db.commit()
    db.refresh(booking)
    return _to_booking_out(booking, facility)