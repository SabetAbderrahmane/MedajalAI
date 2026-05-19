from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import create_access_token, get_current_user, hash_password, verify_password
from app.models import User
from app.schemas.auth import LoginRequest, RegisterRequest
from app.schemas.user import ProfileUpdate, user_payload

router = APIRouter(prefix="/auth", tags=["auth"])


def auth_payload(user: User) -> dict:
    token = create_access_token(user.id, {"email": user.email})
    return {"token": token, "access_token": token, "token_type": "bearer", "user": user_payload(user)}


@router.post("/register")
@router.post("/signup")
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    name = payload.resolved_name
    if not name:
        raise HTTPException(status_code=400, detail="Full name is required")
    existing = db.scalar(select(User).where(User.email == payload.email))
    if existing:
        raise HTTPException(status_code=400, detail="User already exists")
    user = User(full_name=name, email=payload.email, password_hash=hash_password(payload.password))
    db.add(user)
    db.commit()
    db.refresh(user)
    # The current frontend asks signup users to sign in, but returning a token keeps thesis /register complete.
    return auth_payload(user)


@router.post("/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == payload.email))
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    return auth_payload(user)


@router.get("/me")
def me(user: User = Depends(get_current_user)):
    return user_payload(user)


@router.put("/profile")
def update_profile(payload: ProfileUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if payload.newPassword:
        if not payload.currentPassword or not verify_password(payload.currentPassword, user.password_hash):
            raise HTTPException(status_code=400, detail="Current password is incorrect")
        if len(payload.newPassword) < 8:
            raise HTTPException(status_code=400, detail="New password must be at least 8 characters")
        user.password_hash = hash_password(payload.newPassword)
    name = payload.full_name or payload.fullName or payload.name
    if name:
        user.full_name = name
    if payload.email:
        user.email = payload.email.lower().strip()
    currency = payload.preferred_currency or payload.preferredCurrency
    if currency:
        user.preferred_currency = currency.upper()[:3]
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"user": user_payload(user)}
