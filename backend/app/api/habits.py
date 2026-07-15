from fastapi import APIRouter, Depends, HTTPException
from datetime import datetime
from bson import ObjectId
from pydantic import BaseModel
from backend.app.services.db import get_db
from backend.app.api.telemetry import get_current_user_id
import logging

router = APIRouter(prefix="/habits", tags=["Habits & Challenges"])
logger = logging.getLogger(__name__)

class CheckInRequest(BaseModel):
    habit_id: str

class JoinChallengeRequest(BaseModel):
    challenge_id: str

@router.get("")
async def get_habits_and_challenges(user_id: str = Depends(get_current_user_id)):
    db = get_db()
    if db is None:
        raise HTTPException(status_code=500, detail="Database connection not available")
        
    cursor = db.habits.find({"user_id": user_id})
    items = await cursor.to_list(length=100)
    
    for item in items:
        item["_id"] = str(item["_id"])
        if item.get("last_checkin"):
            item["last_checkin"] = item["last_checkin"].isoformat()
            
    return items

@router.post("/checkin")
async def checkin_habit(payload: CheckInRequest, user_id: str = Depends(get_current_user_id)):
    db = get_db()
    if db is None:
        raise HTTPException(status_code=500, detail="Database connection not available")
        
    try:
        query_id = ObjectId(payload.habit_id)
    except Exception:
        query_id = payload.habit_id
        
    habit = await db.habits.find_one({"_id": query_id, "user_id": user_id})
    if not habit:
        raise HTTPException(status_code=404, detail="Habit or challenge record not found")
        
    current_time = datetime.utcnow()
    streak = habit.get("current_streak", 0) + 1
    
    await db.habits.update_one(
        {"_id": query_id},
        {
            "$set": {
                "current_streak": streak,
                "status": "completed",
                "last_checkin": current_time
            }
        }
    )
    
    # Sync: Boost metrics on completing focus or sleep check-ins
    current_date = current_time.strftime("%Y-%m-%d")
    metrics = await db.daily_metrics.find_one({"user_id": user_id, "date": current_date})
    if metrics:
        new_overall = min(100, metrics.get("overall_sync_score", 70) + 5)
        await db.daily_metrics.update_one(
            {"user_id": user_id, "date": current_date},
            {"$set": {"overall_sync_score": new_overall}}
        )
         
    return {
        "status": "success",
        "habit_id": payload.habit_id,
        "new_streak": streak,
        "last_checkin": current_time.isoformat()
    }

@router.post("/join")
async def join_challenge(payload: JoinChallengeRequest, user_id: str = Depends(get_current_user_id)):
    db = get_db()
    if db is None:
        raise HTTPException(status_code=500, detail="Database connection not available")
        
    # If using client-seeded visual IDs, insert user challenge documents
    if payload.challenge_id in ["challenge_1", "challenge_2"]:
        title = "7-Day Sleep Sync Hour" if payload.challenge_id == "challenge_1" else "Productive Focus Sprint"
        
        existing = await db.habits.find_one({"user_id": user_id, "title": title, "type": "challenge"})
        if existing:
            await db.habits.update_one({"_id": existing["_id"]}, {"$set": {"status": "joined"}})
            return {"status": "success", "challenge_id": str(existing["_id"])}
            
        doc = {
            "user_id": user_id,
            "title": title,
            "type": "challenge",
            "current_streak": 0,
            "status": "joined",
            "last_checkin": None
        }
        res = await db.habits.insert_one(doc)
        return {"status": "success", "challenge_id": str(res.inserted_id)}
        
    try:
        query_id = ObjectId(payload.challenge_id)
    except Exception:
        query_id = payload.challenge_id
        
    challenge = await db.habits.find_one({"_id": query_id, "user_id": user_id})
    if not challenge:
        raise HTTPException(status_code=404, detail="Challenge record not found")
        
    await db.habits.update_one(
        {"_id": query_id},
        {"$set": {"status": "joined"}}
    )
    return {"status": "success", "challenge_id": payload.challenge_id}
