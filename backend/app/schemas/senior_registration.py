from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field


class SeniorRegistrationCreate(BaseModel):
    applicant_full_name: str = Field(..., min_length=2, max_length=200)
    first_name: str = Field(..., min_length=1, max_length=100)
    middle_name: str = Field(default="", max_length=100)
    last_name: str = Field(..., min_length=1, max_length=100)
    sex: str = Field(default="M", max_length=16)
    civil_status: str = Field(default="Single", max_length=32)
    classification: str = Field(default="Pensioner", max_length=40)
    contact_no: str = Field(default="", max_length=64)
    address_summary: str = Field(default="", max_length=400)
    payload: dict[str, Any] = Field(default_factory=dict)


class SeniorRegistrationCancelPayload(BaseModel):
    reason: str = Field(..., min_length=3, max_length=500)


class SeniorRegistrationStatusPatch(BaseModel):
    status: Literal["submitted", "review", "ready", "claimed", "approved", "cancelled"]


class SeniorRegistrationResponse(BaseModel):
    id: int
    osca_no: str
    user_id: int
    barangay_id: int | None = None
    applicant_full_name: str
    first_name: str
    middle_name: str
    last_name: str
    sex: str
    civil_status: str
    classification: str
    contact_no: str
    address_summary: str
    status: str
    cancel_reason: str | None = None
    cancelled_at: datetime | None = None
    submitted_at: datetime
    reviewed_at: datetime | None = None
    ready_at: datetime | None = None
    claimed_at: datetime | None = None
    soft_copy_url: str | None = None
    soft_copy_filename: str | None = None
    payload: dict[str, Any] = Field(default_factory=dict)


class SeniorRegistrationListResponse(BaseModel):
    items: list[SeniorRegistrationResponse]
    claimed_count: int
    active_count: int