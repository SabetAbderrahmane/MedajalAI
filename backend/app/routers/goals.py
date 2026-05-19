from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user
from app.models import FinancialGoal, User
from app.routers.common import goal_payload
from app.schemas.goal import GoalContributionIn, GoalIn

router = APIRouter(prefix="/goals", tags=["goals"])


@router.get("")
def list_goals(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    goals = db.scalars(select(FinancialGoal).where(FinancialGoal.user_id == user.id).order_by(FinancialGoal.created_at.desc())).all()
    return [goal_payload(goal) for goal in goals]


@router.post("")
def create_goal(payload: GoalIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    goal = FinancialGoal(user_id=user.id, title=payload.title, target_amount=payload.resolved_target, current_amount=payload.resolved_current, target_date=payload.target_date, status=payload.status)
    db.add(goal)
    db.commit()
    db.refresh(goal)
    return goal_payload(goal)


@router.put("/{goal_id}")
def update_goal(goal_id: str, payload: GoalContributionIn | GoalIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    goal = db.scalar(select(FinancialGoal).where(FinancialGoal.id == goal_id, FinancialGoal.user_id == user.id))
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found")
    if isinstance(payload, GoalContributionIn):
        goal.current_amount += payload.amount
    else:
        goal.title = payload.title
        goal.target_amount = payload.resolved_target
        goal.current_amount = payload.resolved_current
        goal.target_date = payload.target_date
        goal.status = payload.status
    if goal.current_amount >= goal.target_amount:
        goal.status = "completed"
    db.commit()
    db.refresh(goal)
    return goal_payload(goal)


@router.post("/{goal_id}/contribute")
def contribute(goal_id: str, payload: GoalContributionIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return update_goal(goal_id, payload, user, db)


@router.delete("/{goal_id}")
def delete_goal(goal_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    goal = db.scalar(select(FinancialGoal).where(FinancialGoal.id == goal_id, FinancialGoal.user_id == user.id))
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found")
    db.delete(goal)
    db.commit()
    return {"success": True}
