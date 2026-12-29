from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field


class LuponCreate(BaseModel):
    respondent_name: str = Field(..., min_length=2, max_length=180)
    respondent_contact: str | None = Field(default=None, max_length=60)
    respondent_address: str = Field(..., min_length=3)
    category: str = Field(..., min_length=2, max_length=120)
    incident_date: date
    incident_location: str = Field(..., min_length=2)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    narrative: str = Field(..., min_length=5)
    evidence_name: str | None = Field(default=None, max_length=255)
    evidence_url: str | None = None


class LuponCancel(BaseModel):
    reason: str = Field(..., min_length=2, max_length=160)
    details: str | None = None


class LuponSchedule(BaseModel):
    hearing_schedule: str = Field(..., min_length=2, max_length=120)
    hearing_venue: str = Field(default="Barangay Hall — Lupon Office", max_length=180)
    status: str = Field(default="scheduled", pattern="^(scheduled|mediation)$")


class LuponResolve(BaseModel):
    status: str = Field(..., pattern="^(settled|cfa)$")
    settlement_summary: str | None = None
    settlement_doc_url: str | None = None


class LuponOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    reference_code: str
    barangay_id: int
    complainant_id: int
    respondent_name: str
    respondent_contact: str | None = None
    respondent_address: str
    category: str
    incident_date: date
    incident_location: str
    latitude: float | None = None
    longitude: float | None = None
    narrative: str
    evidence_name: str | None = None
    evidence_url: str | None = None
    status: str
    hearing_schedule: str | None = None
    hearing_venue: str
    settlement_summary: str | None = None
    settlement_doc_url: str | None = None
    cancel_reason: str | None = None
    cancel_details: str | None = None
    created_at: datetime
    updated_at: datetime
    resolved_at: datetime | None = None