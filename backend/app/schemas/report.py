from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class IncidentPhotoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    storage_path: str
    original_filename: str
    content_type: str
    file_size: int
    uploaded_at: datetime


class IncidentReportOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    reference_code: str
    user_id: int
    barangay_id: int
    category: str
    title: str
    description: str
    urgency: str
    purok: str
    landmark: str
    latitude: float | None = None
    longitude: float | None = None
    observed_at: datetime | None = None
    is_anonymous: bool
    status: str
    assigned_unit: str
    resolution_note: str | None = None
    resolution_photo_url: str | None = None
    auto_confirm_hours: int
    auto_confirm_at: datetime | None = None
    auto_confirmed: bool
    reopen_count: int
    rating: int | None = None
    feedback_note: str | None = None
    cancel_reason: str | None = None
    cancelled_at: datetime | None = None
    submitted_at: datetime
    acknowledged_at: datetime | None = None
    in_progress_at: datetime | None = None
    resolved_at: datetime | None = None
    closed_at: datetime | None = None
    photos: list[IncidentPhotoOut] = []


class IncidentReportListOut(BaseModel):
    items: list[IncidentReportOut]
    active_count: int
    in_progress_count: int
    resolved_count: int


class PublicIncidentOut(BaseModel):
    id: int
    reference_code: str
    category: str
    title: str
    description: str
    urgency: str
    purok: str
    landmark: str
    latitude: float | None = None
    longitude: float | None = None
    status: str
    assigned_unit: str
    resolution_note: str | None = None
    resolution_photo_url: str | None = None
    submitted_at: datetime
    reporter_display: str
    confirmations_count: int
    confirmed_by_me: bool


class UpvoteResponse(BaseModel):
    reference_code: str
    confirmations_count: int
    confirmed_by_me: bool


class IncidentCancelIn(BaseModel):
    reason: str = Field(..., min_length=3, max_length=500)


class IncidentVerifyIn(BaseModel):
    action: str = Field(..., pattern="^(confirm|reopen)$")
    rating: int | None = Field(default=None, ge=1, le=5)
    feedback_note: str | None = Field(default=None, max_length=500)


class PatrolUnitOut(BaseModel):
    official_id: int
    display_name: str
    role_label: str
    purok_area: str
    latitude: float
    longitude: float
    heading: float | None = None
    updated_at: datetime
    distance_meters: int | None = None