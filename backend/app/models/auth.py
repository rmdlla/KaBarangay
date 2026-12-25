from datetime import datetime

from sqlalchemy import Boolean, CheckConstraint, DateTime, ForeignKey, Integer, String, func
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
    privacy_accepted: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    role: Mapped[str] = mapped_column(String(30), nullable=False, default="resident")
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="active")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    barangay: Mapped["Barangay"] = relationship("Barangay", back_populates="users")