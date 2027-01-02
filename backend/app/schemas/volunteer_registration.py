from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field


class VolunteerRegistrationCreate(BaseModel):
    category: Literal["HLT", "DRR", "ENV", "EDU", "EVT", "SKK"]
    applicant_full_name: str = Field(..., min_length=2, max_length=200)
    first_name: str = Field(..., min_length=1, max_length=100)
    middle_name: str = Field(default="", max_length=100)
    last_name: str = Field(..., min_length=1, max_length=100)
    suffix: str = Field(default="", max_length=24)
    sex: str = Field(default="", max_length=16)
    civil_status: str = Field(default="", max_length=32)
    contact_no: str = Field(default="", max_length=64)
    address_summary: str = Field(default="", max_length=400)
    payload: dict[str, Any] = Field(default_factory=dict)


class VolunteerRegistrationCancelPayload(BaseModel):
    reason: str = Field(..., min_length=3, max_length=500)


class VolunteerRegistrationStatusPatch(BaseModel):
    status: Literal["submitted", "review", "ready", "claimed", "approved", "cancelled"]


class VolunteerRegistrationResponse(BaseModel):
    id: int
    reg_no: str
    user_id: int
    barangay_id: int | None = None
    category: str
    applicant_full_name: str
    first_name: str
    middle_name: str
    last_name: str
    suffix: str
    sex: str
    civil_status: str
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


class VolunteerRegistrationListResponse(BaseModel):
    items: list[VolunteerRegistrationResponse]
    claimed_count: int
    active_count: int