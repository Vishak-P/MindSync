from fastapi import APIRouter, Depends, HTTPException
from datetime import datetime
from backend.app.services.db import get_db
from backend.app.api.telemetry import get_current_user_id
import logging

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])
logger = logging.getLogger(__name__)

@router.get("")
async def get_dashboard_data(user_id: str = Depends(get_current_user_id)):
    db = get_db()
    if db is None:
        raise HTTPException(status_code=500, detail="Database connection not available")
        
    current_date_str = datetime.utcnow().strftime("%Y-%m-%d")
    
    # Query today's aggregate metrics
    metrics = await db.daily_metrics.find_one({"user_id": user_id, "date": current_date_str})
    
    from datetime import timedelta
    yesterday_date_str = (datetime.utcnow() - timedelta(days=1)).strftime("%Y-%m-%d")
    yesterday_metrics = await db.daily_metrics.find_one({"user_id": user_id, "date": yesterday_date_str})
    if yesterday_metrics and "_id" in yesterday_metrics:
        yesterday_metrics["_id"] = str(yesterday_metrics["_id"])
    
    if not metrics:
        # Fallback default configuration if user hasn't synced yet today
        metrics = {
            "user_id": user_id,
            "date": current_date_str,
            "focus_score": 80,
            "learning_score": 30,
            "sleep_score": 85,
            "productivity_score": 75,
            "overall_sync_score": 70,
            "detected_patterns": []
        }
    else:
        if "_id" in metrics:
            metrics["_id"] = str(metrics["_id"])
            
    # Retrieve active habits list
    habits_cursor = db.habits.find({"user_id": user_id, "type": "habit"})
    habits = await habits_cursor.to_list(length=50)
    for h in habits:
        h["_id"] = str(h["_id"])
        if h.get("last_checkin"):
            h["last_checkin"] = h["last_checkin"].isoformat()
            
    # Retrieve user's joined/completed challenges
    challenges_cursor = db.habits.find({"user_id": user_id, "type": "challenge"})
    challenges = await challenges_cursor.to_list(length=50)
    for c in challenges:
        c["_id"] = str(c["_id"])
        if c.get("last_checkin"):
            c["last_checkin"] = c["last_checkin"].isoformat()
            
    # If challenges is empty, seed a few available challenges mock catalog in response
    if not challenges:
        challenges = [
            {
                "_id": "challenge_1",
                "user_id": user_id,
                "title": "7-Day Sleep Sync Hour",
                "type": "challenge",
                "current_streak": 0,
                "status": "available",
                "last_checkin": None
            },
            {
                "_id": "challenge_2",
                "user_id": user_id,
                "title": "Productive Focus Sprint",
                "type": "challenge",
                "current_streak": 0,
                "status": "available",
                "last_checkin": None
            }
        ]
        
    # Retrieve today's app suggestions
    suggestions_doc = await db.app_usage_suggestions.find_one({"user_id": user_id, "date": current_date_str})
    suggestions = suggestions_doc.get("suggestions", []) if suggestions_doc else []
    
    # Retrieve today's user app usage telemetry
    app_usage = await db.user_app_usage.find_one({"user_id": user_id, "date": current_date_str})
    apps = app_usage.get("apps", []) if app_usage else []
        
    return {
        "metrics": metrics,
        "yesterday_metrics": yesterday_metrics,
        "habits": habits,
        "challenges": challenges,
        "app_suggestions": suggestions,
        "apps": apps
    }
