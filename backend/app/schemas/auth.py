import re
from pydantic import BaseModel, Field, field_validator


EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class RegisterRequest(BaseModel):
    full_name: str | None = None
    fullName: str | None = None
    name: str | None = None
    email: str
    password: str = Field(min_length=8)

    @field_validator("email")
    @classmethod
    def valid_email(cls, value: str) -> str:
        value = value.lower().strip()
        if not EMAIL_RE.match(value):
            raise ValueError("email must be valid")
        return value

    @property
    def resolved_name(self) -> str:
        return (self.full_name or self.fullName or self.name or "").strip()


class LoginRequest(BaseModel):
    email: str
    password: str

    @field_validator("email")
    @classmethod
    def valid_email(cls, value: str) -> str:
        value = value.lower().strip()
        if not EMAIL_RE.match(value):
            raise ValueError("email must be valid")
        return value
