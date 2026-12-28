from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field, field_validator

SuffixType = Literal["Jr.", "Sr.", "II", "III", "IV", "V"]


class UserProfileResponse(BaseModel):
    id: int
    barangay_id: int
    first_name: str
    middle_name: str | None = None
    last_name: str
    suffix: str | None = None
    full_name: str
    email: str
    contact_number: str
    mobile_number: str
    role: str
    status: str
    birth_date: date | None = None
    birth_place: str | None = None
    sex: str | None = None
    civil_status: str | None = None
    citizenship: str | None = None
    house_unit_no: str | None = None
    house_bldg: str | None = None
    street_purok: str
    zip_code: str
    psgc_code: str | None = None
    region_name: str | None = None
    province_name: str | None = None
    city_name: str | None = None
    barangay_name: str | None = None
    residency_since: date | None = None
    emergency_contact_name: str | None = None
    emergency_contact_phone: str | None = None
    avatar_url: str | None = None
    profile_updated_at: datetime | None = None


class ProfilePatchRequest(BaseModel):
    first_name: str | None = Field(default=None, min_length=1, max_length=100)
    middle_name: str | None = Field(default=None, max_length=100)
    last_name: str | None = Field(default=None, min_length=1, max_length=100)
    suffix: SuffixType | None = Field(default=None)
    birth_date: date | None = None
    birth_place: str | None = Field(default=None, max_length=200)
    sex: str | None = Field(default=None, max_length=20)
    civil_status: str | None = Field(default=None, max_length=30)
    citizenship: str | None = Field(default=None, max_length=80)
    house_unit_no: str | None = Field(default=None, max_length=100)
    street_purok: str | None = Field(default=None, min_length=1, max_length=150)
    zip_code: str | None = Field(default=None, max_length=10)
    residency_since: date | None = None
    emergency_contact_name: str | None = Field(default=None, max_length=150)
    emergency_contact_phone: str | None = Field(default=None, max_length=30)
    psgc_code: str | None = Field(default=None, max_length=50)
    barangay_name: str | None = Field(default=None, max_length=150)
    city_name: str | None = Field(default=None, max_length=150)
    province_name: str | None = Field(default=None, max_length=150)
    region_name: str | None = Field(default=None, max_length=150)

    @field_validator("suffix", mode="before")
    @classmethod
    def normalize_suffix(cls, value: object) -> object:
        if value is None:
            return None
        if isinstance(value, str):
            cleaned = value.strip()
            if not cleaned:
                return None
            suffix_map = {
                "jr": "Jr.",
                "jr.": "Jr.",
                "sr": "Sr.",
                "sr.": "Sr.",
                "ii": "II",
                "iii": "III",
                "iv": "IV",
                "v": "V",
            }
            return suffix_map.get(cleaned.lower(), cleaned)
        return value

    @field_validator("residency_since", "birth_date", mode="before")
    @classmethod
    def empty_date_to_none(cls, value: object) -> object:
        if value == "":
            return None
        return value

    @field_validator("residency_since")
    @classmethod
    def validate_residency_since(cls, value: date | None) -> date | None:
        if value and value > date.today():
            raise ValueError("Date moved in cannot be in the future.")
        return value


class AvatarUploadResponse(BaseModel):
    avatar_url: str