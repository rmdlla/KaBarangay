from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field


class PetRegistrationCreate(BaseModel):
    owner_full_name: str = Field(..., min_length=2, max_length=200)
    pet_name: str = Field(..., min_length=1, max_length=120)
    species: str = Field(..., min_length=1, max_length=40)
    breed: str = Field(default="", max_length=120)
    sex: str = Field(default="Male", max_length=32)
    reproductive_status: str = Field(default="Intact", max_length=40)
    payload: dict[str, Any] = Field(default_factory=dict)


class PetRegistrationCancelPayload(BaseModel):
    reason: str = Field(..., min_length=3, max_length=500)


class PetRegistrationStatusPatch(BaseModel):
    status: Literal["submitted", "review", "ready", "claimed", "approved", "cancelled"]


class PetRegistrationResponse(BaseModel):
    id: int
    tag_no: str
    user_id: int
    barangay_id: int | None = None
    owner_full_name: str
    pet_name: str
    species: str
    breed: str
    sex: str
    reproductive_status: str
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


class PetRegistrationListResponse(BaseModel):
    items: list[PetRegistrationResponse]
    claimed_count: int
    active_count: int