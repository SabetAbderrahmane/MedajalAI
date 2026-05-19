from pydantic import BaseModel


class ProfileUpdate(BaseModel):
    full_name: str | None = None
    fullName: str | None = None
    name: str | None = None
    email: str | None = None
    preferred_currency: str | None = None
    preferredCurrency: str | None = None
    currentPassword: str | None = None
    newPassword: str | None = None


def user_payload(user) -> dict:
    return {
        "id": user.id,
        "full_name": user.full_name,
        "fullName": user.full_name,
        "name": user.full_name,
        "email": user.email,
        "preferred_currency": user.preferred_currency,
        "preferredCurrency": user.preferred_currency,
    }
