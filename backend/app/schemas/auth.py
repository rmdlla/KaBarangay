import re
from typing import Literal

from pydantic import BaseModel, EmailStr, Field, field_validator

SuffixType = Literal["Jr.", "Sr.", "II", "III", "IV", "V"]

ALLOWED_OFFICIAL_ROLES = {
    "barangay_captain",
    "secretary",
    "treasurer",
    "kagawad",
    "sk_chairman",
    "staff",
}


def normalize_ph_mobile_value(raw: str) -> str:
    digits = re.sub(r"\D", "", str(raw or ""))
    if re.fullmatch(r"639\d{9}", digits):
        return f"0{digits[2:]}"
    if re.fullmatch(r"9\d{9}", digits):
        return f"0{digits}"
    return digits


class SignupRequest(BaseModel):
    first_name: str = Field(..., min_length=1, max_length=100)
    middle_name: str | None = Field(default=None, max_length=100)
    last_name: str = Field(..., min_length=1, max_length=100)
    suffix: SuffixType | None = Field(default=None)
    mobile: str = Field(..., min_length=10, max_length=20)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)
    house_no: str | None = Field(default=None, max_length=100)
    street_purok: str = Field(..., min_length=1, max_length=150)
    zip_code: str = Field(..., min_length=4, max_length=10)
    privacy_accepted: bool

    # PSGC / Barangay info from Step 2 picker
    psgc_code: str = Field(..., min_length=1, max_length=50)
    barangay_name: str = Field(..., min_length=1, max_length=150)
    city_name: str = Field(..., min_length=1, max_length=150)
    province_name: str = Field(..., min_length=1, max_length=150)
    region_name: str = Field(..., min_length=1, max_length=150)

    # Optional: only used by Officials signup flow (?type=officials)
    is_official_request: bool = False
    requested_role: str | None = Field(default=None, max_length=30)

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

    @field_validator("mobile", mode="before")
    @classmethod
    def validate_mobile(cls, value: object) -> str:
        normalized = normalize_ph_mobile_value(str(value or ""))
        if not re.fullmatch(r"09\d{9}", normalized):
            raise ValueError("Enter a valid 11-digit Philippine mobile number (09XXXXXXXXX).")
        return normalized

    @field_validator("zip_code", mode="before")
    @classmethod
    def validate_zip_code(cls, value: object) -> str:
        cleaned = re.sub(r"\D", "", str(value or ""))
        if not re.fullmatch(r"\d{4}", cleaned):
            raise ValueError("Enter a valid 4-digit ZIP code.")
        return cleaned

    @field_validator("requested_role", mode="before")
    @classmethod
    def normalize_requested_role(cls, value: object) -> str | None:
        if value is None:
            return None
        cleaned = str(value).strip().lower()
        return cleaned or None


class SignupResponse(BaseModel):
    id: int
    email: str
    role: str
    status: str
    message: str


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1)


class UserSummary(BaseModel):
    id: int
    barangay_id: int
    first_name: str
    middle_name: str | None
    last_name: str
    suffix: str | None = None
    email: str
    role: str
    status: str


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserSummary