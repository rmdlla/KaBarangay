from datetime import date, datetime

from sqlalchemy import (
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.db.session import Base


class LuponCase(Base):
    __tablename__ = "lupon_cases"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    reference_code: Mapped[str] = mapped_column(String(40), unique=True, nullable=False, index=True)
    barangay_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("barangays.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    complainant_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )

    respondent_name: Mapped[str] = mapped_column(String(180), nullable=False)
    respondent_contact: Mapped[str | None] = mapped_column(String(60), nullable=True)
    respondent_address: Mapped[str] = mapped_column(Text, nullable=False)

    category: Mapped[str] = mapped_column(String(120), nullable=False)
    incident_date: Mapped[date] = mapped_column(Date, nullable=False)
    incident_location: Mapped[str] = mapped_column(Text, nullable=False)
    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    narrative: Mapped[str] = mapped_column(Text, nullable=False)

    evidence_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    evidence_url: Mapped[str | None] = mapped_column(Text, nullable=True)

    status: Mapped[str] = mapped_column(String(24), nullable=False, default="filed", index=True)

    hearing_schedule: Mapped[str | None] = mapped_column(String(120), nullable=True)
    hearing_venue: Mapped[str] = mapped_column(
        String(180),
        nullable=False,
        default="Barangay Hall — Lupon Office",
    )

    settlement_summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    settlement_doc_url: Mapped[str | None] = mapped_column(Text, nullable=True)

    cancel_reason: Mapped[str | None] = mapped_column(String(160), nullable=True)
    cancel_details: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)