from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user
from app.models import User
from app.routers.auth import update_profile
from app.schemas.user import ProfileUpdate, user_payload

router = APIRouter(tags=["users"])


@router.get("/user/profile")
@router.get("/settings")
def profile(user: User = Depends(get_current_user)):
    return user_payload(user)


@router.put("/user/profile")
@router.put("/settings")
def profile_update(payload: ProfileUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return update_profile(payload, user, db)["user"]
