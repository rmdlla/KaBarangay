from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field


class MedicineOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    dosage: str
    category: str
    stock_qty: int
    low_stock_threshold: int
    requires_prescription: bool
    updated_at: datetime


class MedicineRequestOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    reference_code: str
    medicine_id: int
    medicine_name: str
    qty_requested: int
    pickup_date: date
    prescription_path: str | None = None
    status: str
    remarks: str | None = None
    submitted_at: datetime
    claimed_at: datetime | None = None


class MedicineRequestListOut(BaseModel):
    items: list[MedicineRequestOut]


class AyudaScheduleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    program: str
    date: date
    venue: str
    requirements: str
    status: str


class ResidentEligibilityOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    program: str
    status: str
    batch: str
    remarks: str


class AyudaApplicationCreateIn(BaseModel):
    assistance_type: str = Field(..., min_length=2, max_length=80)
    reason: str = Field(..., min_length=5, max_length=2000)
    estimated_amount: float | None = Field(default=None, ge=0)


class AyudaApplicationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    reference_code: str
    assistance_type: str
    estimated_amount: float | None = None
    reason: str
    documents: list[str] = Field(default_factory=list)
    status: str
    submitted_at: datetime
    released_at: datetime | None = None


class AyudaMeOut(BaseModel):
    eligibility: list[ResidentEligibilityOut]
    applications: list[AyudaApplicationOut]