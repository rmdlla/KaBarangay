from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, JSON, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base


class VolunteerRegistration(Base):
    __tablename__ = "volunteer_registrations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    reg_no: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    barangay_id: Mapped[int | None] = mapped_column(Integer, index=True, nullable=True)

    category: Mapped[str] = mapped_column(String(16), index=True, nullable=False)
    applicant_full_name: Mapped[str] = mapped_column(String(200), nullable=False)
    first_name: Mapped[str] = mapped_column(String(100), nullable=False)
    middle_name: Mapped[str] = mapped_column(String(100), default="", nullable=False)
    last_name: Mapped[str] = mapped_column(String(100), nullable=False)
    suffix: Mapped[str] = mapped_column(String(24), default="", nullable=False)
    sex: Mapped[str] = mapped_column(String(16), default="", nullable=False)
    civil_status: Mapped[str] = mapped_column(String(32), default="", nullable=False)
    contact_no: Mapped[str] = mapped_column(String(64), default="", nullable=False)
    address_summary: Mapped[str] = mapped_column(String(400), default="", nullable=False)

    status: Mapped[str] = mapped_column(String(32), default="submitted", index=True, nullable=False)
    cancel_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    submitted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    ready_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    claimed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    soft_copy_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    soft_copy_filename: Mapped[str | None] = mapped_column(String(255), nullable=True)

    payload: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)