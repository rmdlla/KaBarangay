from datetime import date, datetime
from decimal import Decimal
from typing import Any, Literal

from pydantic import BaseModel, Field

DocumentType = Literal[
    "clearance",
    "barangay-id",
    "cedula",
    "indigency",
    "residency",
    "jobseeker",
    "business-permit",
    "building-permit",
    "excavation-permit",
    "event-permit",
    "hauling-permit",
]

RequestStatus = Literal[
    "submitted",
    "verified",
    "signed",
    "ready_for_pickup",
    "released",
    "cancelled",
]


class DocumentRequestCreate(BaseModel):
    document_type: DocumentType = "clearance"
    copies: int = Field(default=1, ge=1, le=5)
    full_name: str = Field(..., min_length=1, max_length=255)
    mobile_number: str = Field(..., min_length=5, max_length=30)
    address: str = Field(..., min_length=1)
    purpose: str = Field(..., min_length=1)
    sms_alert: bool = True
    extra_payload: dict[str, Any] = Field(default_factory=dict)


class DocumentRequestStatusPatch(BaseModel):
    status: RequestStatus


class DocumentRequestCancelPayload(BaseModel):
    reason: str = Field(..., min_length=3, max_length=300)


class DocumentRequestFileResponse(BaseModel):
    id: int
    file_kind: str
    original_filename: str
    content_type: str
    file_size: int
    storage_path: str
    uploaded_at: datetime

    model_config = {"from_attributes": True}


class DocumentRequestResponse(BaseModel):
    id: int
    reference_code: str
    user_id: int
    barangay_id: int
    document_type: str
    title: str
    copies: int
    unit_fee: Decimal
    total_fee: Decimal
    payment_mode: str
    full_name: str
    mobile_number: str
    address: str
    purpose: str
    status: str
    cancel_reason: str | None = None
    cancelled_at: datetime | None = None
    sms_alert: bool
    target_release_date: date | None
    submitted_at: datetime
    verified_at: datetime | None
    signed_at: datetime | None
    ready_at: datetime | None
    released_at: datetime | None
    files: list[DocumentRequestFileResponse] = []

    model_config = {"from_attributes": True}


class DocumentRequestListResponse(BaseModel):
    items: list[DocumentRequestResponse]
    ready_count: int
    process_count: int
    released_count: int