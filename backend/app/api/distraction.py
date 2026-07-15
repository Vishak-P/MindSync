from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel
from typing import List
from backend.app.core.security import decode_access_token
import logging

router = APIRouter(prefix="/distraction", tags=["Distraction"])
logger = logging.getLogger(__name__)


async def get_current_user_id(authorization: str = Header(...)):
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Invalid authorization header format")
    token = authorization.split(" ")[1]
    payload = decode_access_token(token)
    if not payload or "sub" not in payload:
        raise HTTPException(status_code=401, detail="Invalid token")
    return payload["sub"]


class DistractionRecommendRequest(BaseModel):
    app_name: str
    usage_minutes: int
    limit_minutes: int
    active_goals: List[str] = []


@router.post("/recommend")
async def get_distraction_recommendation(
    payload: DistractionRecommendRequest,
    user_id: str = Depends(get_current_user_id)
):
    """
    Real-time AI distraction recommendation endpoint.
    Called by the DistractionScreen when a user exceeds their time limit.
    Uses Gemini AI to generate a personalized, goal-aware message.
    """
    try:
        from backend.app.llm_layer.gemini_client import generate_distraction_ai_recommendation
        recommendation = await generate_distraction_ai_recommendation(
            distracted_app=payload.app_name,
            usage_minutes=payload.usage_minutes,
            limit_minutes=payload.limit_minutes,
            active_goals=payload.active_goals
        )
        logger.info(
            f"[Distraction Recommend] user={user_id}, app={payload.app_name}, "
            f"usage={payload.usage_minutes}m, limit={payload.limit_minutes}m"
        )
        return {"recommendation": recommendation, "status": "success"}
    except Exception as e:
        logger.error(f"[Distraction Recommend] Error: {e}", exc_info=True)
        # Graceful fallback
        goals = payload.active_goals
        action = f"focus on your goal: '{goals[0]}'" if goals else "work on your personal growth"
        fallback = (
            f"You've spent {payload.usage_minutes} minutes on {payload.app_name} today, "
            f"{payload.usage_minutes - payload.limit_minutes} minutes over your limit. "
            f"Take a break and {action}."
        )
        return {"recommendation": fallback, "status": "fallback"}
