from datetime import date, datetime

from sqlalchemy import Boolean, CheckConstraint, Date, DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base


class Barangay(Base):
    __tablename__ = "barangays"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    psgc_code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    barangay_name: Mapped[str] = mapped_column(String(150), nullable=False)
    city_name: Mapped[str] = mapped_column(String(150), nullable=False)
    province_name: Mapped[str] = mapped_column(String(150), nullable=False)
    region_name: Mapped[str] = mapped_column(String(150), nullable=False)
    zip_code: Mapped[str | None] = mapped_column(String(10), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    users: Mapped[list["User"]] = relationship("User", back_populates="barangay")


class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint(
            "suffix IS NULL OR suffix IN ('Jr.', 'Sr.', 'II', 'III', 'IV', 'V')",
            name="chk_users_suffix",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    barangay_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("barangays.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    first_name: Mapped[str] = mapped_column(String(100), nullable=False)
    middle_name: Mapped[str | None] = mapped_column(String(100), nullable=True)
    last_name: Mapped[str] = mapped_column(String(100), nullable=False)
    suffix: Mapped[str | None] = mapped_column(String(16), nullable=True)
    mobile_number: Mapped[str] = mapped_column(String(20), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    house_bldg: Mapped[str | None] = mapped_column(String(100), nullable=True)
    street_purok: Mapped[str] = mapped_column(String(150), nullable=False)
    zip_code: Mapped[str] = mapped_column(String(10), nullable=False)
    house_unit_no: Mapped[str | None] = mapped_column(String(120), nullable=True)
    region_name: Mapped[str | None] = mapped_column(String(150), nullable=True)
    province_name: Mapped[str | None] = mapped_column(String(150), nullable=True)
    city_name: Mapped[str | None] = mapped_column(String(150), nullable=True)
    barangay_name: Mapped[str | None] = mapped_column(String(150), nullable=True)
    region_code: Mapped[str | None] = mapped_column(String(20), nullable=True)
    province_code: Mapped[str | None] = mapped_column(String(20), nullable=True)
    city_code: Mapped[str | None] = mapped_column(String(20), nullable=True)
    barangay_code: Mapped[str | None] = mapped_column(String(20), nullable=True)
    birth_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    birth_place: Mapped[str | None] = mapped_column(String(200), nullable=True)
    sex: Mapped[str | None] = mapped_column(String(20), nullable=True)
    civil_status: Mapped[str | None] = mapped_column(String(30), nullable=True)
    citizenship: Mapped[str | None] = mapped_column(String(80), nullable=True)
    residency_since: Mapped[date | None] = mapped_column(Date, nullable=True)
    emergency_contact_name: Mapped[str | None] = mapped_column(String(150), nullable=True)
    emergency_contact_phone: Mapped[str | None] = mapped_column(String(30), nullable=True)
    avatar_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    profile_updated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    privacy_accepted: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    role: Mapped[str] = mapped_column(String(30), nullable=False, default="resident")
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="active")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    barangay: Mapped["Barangay"] = relationship("Barangay", back_populates="users")