from fastapi import APIRouter, Depends, Header, HTTPException, status, BackgroundTasks
from typing import List
from datetime import datetime
from bson import ObjectId
from backend.app.models.schemas import TelemetrySyncPayload, DailyMetrics, UserSchedule
from backend.app.services.db import get_db
from backend.app.services.fcm import send_push_notification
from backend.app.core.security import decode_access_token
from backend.app.ai_engine.scoring import calculate_scores
import logging

router = APIRouter(prefix="/telemetry", tags=["Telemetry"])
logger = logging.getLogger(__name__)

async def get_current_user_id(authorization: str = Header(...)):
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Invalid authorization header format")
    token = authorization.split(" ")[1]
    payload = decode_access_token(token)
    if not payload or "sub" not in payload:
        raise HTTPException(status_code=401, detail="Invalid token")
    return payload["sub"]

async def get_current_user(authorization: str = Header(...)):
    user_id = await get_current_user_id(authorization)
    db = get_db()
    if db is None:
        raise HTTPException(status_code=500, detail="Database connection not available")
    user = await find_user_by_id(db, user_id)
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user

async def find_user_by_id(db, user_id: str):
    try:
        return await db.users.find_one({"_id": ObjectId(user_id)})
    except Exception:
        return await db.users.find_one({"_id": user_id})

async def process_scoring_background(user_id: str, date_str: str):
    """
    Recalculates metrics. Uses Pandas and Sklearn algorithms
    to compute user wellness indicators, save results, and trigger FCM alerts.
    Returns the metric document and goal suggestions list.
    """
    db = get_db()
    if db is None:
        logger.error("DB connection not available in background worker.")
        return None, []
        
    try:
        from datetime import timezone
        # Define date range in UTC
        start_dt = datetime.strptime(date_str, "%Y-%m-%d").replace(tzinfo=timezone.utc)
        end_dt = start_dt.replace(hour=23, minute=59, second=59, microsecond=999999, tzinfo=timezone.utc)
        
        # Load telemetry records for the target day
        cursor = db.telemetry_raw.find({
            "user_id": user_id,
            "timestamp": {"$gte": start_dt, "$lte": end_dt}
        })
        records = await cursor.to_list(length=1000)
        
        # Convert documents to plain dicts suitable for Pandas loading
        telemetry_list = []
        for r in records:
            ts = r.get("timestamp")
            if ts:
                if ts.tzinfo is None:
                    ts = ts.replace(tzinfo=timezone.utc)
                else:
                    ts = ts.astimezone(timezone.utc)
            else:
                ts = datetime.now(timezone.utc)
                
            telemetry_list.append({
                "app_package_name": r.get("app_package_name"),
                "app_category": r.get("app_category"),
                "duration_seconds": r.get("duration_seconds"),
                "open_count": r.get("open_count"),
                "notification_count": r.get("notification_count"),
                "timestamp": ts
            })
            
        user = await find_user_by_id(db, user_id)
        if not user:
            logger.error(f"User {user_id} not found during scoring processing.")
            return None, []
            
        # Parse schedule schema
        sched_data = user.get("schedule", {})
        schedule = UserSchedule(
            sleep_start=sched_data.get("sleep_start", "22:00"),
            sleep_end=sched_data.get("sleep_end", "07:00"),
            work_start=sched_data.get("work_start", "09:00"),
            work_end=sched_data.get("work_end", "17:00")
        )
        
        # Pull historical metrics to feed Isolation Forest
        hist_cursor = db.daily_metrics.find({"user_id": user_id}).sort("date", -1).limit(10)
        historical_docs = await hist_cursor.to_list(length=10)
        
        # Run AI scoring engine (passing user to support goals logic inside scoring)
        scores, patterns = calculate_scores(telemetry_list, schedule, historical_docs, user)
        
        # Call Gemini suggestions generator Tier 2 layer
        active_goals = user.get("active_goals", []) or user.get("goals", []) or []
        from backend.app.llm_layer.gemini_client import generate_gemini_suggestions
        gemini_text = await generate_gemini_suggestions(
            focus_score=scores["focus_score"],
            learning_score=scores["learning_score"],
            sleep_score=scores["sleep_score"],
            productivity_score=scores["productivity_score"],
            overall_sync_score=scores["overall_sync_score"],
            active_goals=active_goals,
            flagged_anomalies=patterns
        )
        
        # Persist calculated metrics to Database
        metric_doc = {
            "user_id": user_id,
            "date": date_str,
            "focus_score": scores["focus_score"],
            "learning_score": scores["learning_score"],
            "sleep_score": scores["sleep_score"],
            "productivity_score": scores["productivity_score"],
            "overall_sync_score": scores["overall_sync_score"],
            "detected_patterns": patterns,
            "gemini_suggestions": gemini_text,
            "last_updated": datetime.now(timezone.utc)
        }
        
        await db.daily_metrics.update_one(
            {"user_id": user_id, "date": date_str},
            {"$set": metric_doc},
            upsert=True
        )
        logger.info(f"Daily metrics for user {user_id} saved for {date_str}. Overall score: {scores['overall_sync_score']}.")
        
        # Goal Alignment Engine Suggestions logic
        suggestions = []
        try:
            from backend.app.ai_engine.goal_analysis import analyze_goals_alignment
            active_goals = user.get("active_goals", []) or user.get("goals", []) or []
            suggestions = analyze_goals_alignment(telemetry_list, active_goals)
            
            # Persist suggestions to MongoDB
            await db.app_usage_suggestions.update_one(
                {"user_id": user_id, "date": date_str},
                {
                    "$set": {
                        "user_id": user_id,
                        "date": date_str,
                        "suggestions": suggestions,
                        "last_updated": datetime.now(timezone.utc)
                    }
                },
                upsert=True
            )
            
            # Send targeted FCM Push notifications for severe goal conflicts
            for sug in suggestions:
                if sug["status"] == "Conflict" and sug["duration_seconds"] > 3600:
                    await send_push_notification(
                        user_id=user_id,
                        title="MindSync Alert: Severe Goal Conflict",
                        body=f"You spent {round(sug['duration_seconds']/3600, 1)}h on {sug['app_name']} today, which conflicts with your goals. Tap to activate Focus Session.",
                        data={"screen": "Focus"}
                    )
        except Exception as e:
            logger.error(f"Error in goal alignment / suggestions worker: {e}", exc_info=True)
        
        # Trigger FCM Alerts if critical patterns are isolated
        device_token = user.get("device_token")
        for pattern in patterns:
            title = ""
            body = ""
            screen = "Dashboard"
            
            if pattern == "Focus session broken":
                title = "MindSync Alert: Focus Boundary Broken"
                body = "Distraction app usage was flagged during your scheduled work hours. Take a deep breath and reset."
                screen = "Focus"
            elif pattern == "Late-night scrolling detected":
                title = "MindSync Alert: Sleep Warning"
                body = "Using your phone in bed disrupts rest quality. Try winding down without your screen tonight."
                screen = "Insights"
            elif pattern == "Sudden drop in learning engagement":
                title = "MindSync Alert: Growth Goal Goalpost"
                body = "We noticed you spent less time on learning apps today. Let's aim to squeeze in a 15-minute study window."
                screen = "Dashboard"
            elif pattern == "Work hours focus breach":
                title = "MindSync Alert: Work Focus Breach"
                body = "A significant deviation in your work hours focus was flagged by Scikit-Learn. Tap to activate Focus Mode."
                screen = "Focus"
            elif pattern == "Sleep cycle disruption flagged":
                title = "MindSync Alert: Sleep Disruption"
                body = "Your sleep score has deviated from your historical baseline. Minimize screen time before bed."
                screen = "Insights"
            elif pattern == "Severe productivity dip":
                title = "MindSync Alert: Productivity Dip"
                body = "We detected a severe drop in your daily productivity score. Let's start a quick focus session."
                screen = "Focus"
                
            if title and body:
                if device_token:
                    from backend.app.services.fcm import send_behavioral_alert
                    await send_behavioral_alert(device_token=device_token, title=title, body=body)
                else:
                    await send_push_notification(
                        user_id=user_id,
                        title=title,
                        body=body,
                        data={"screen": screen}
                    )
                
        return metric_doc, suggestions
    except Exception as e:
        logger.error(f"Error in background scoring task: {e}", exc_info=True)
        return None, []

@router.post("/sync")
async def sync_telemetry(
    payload: TelemetrySyncPayload,
    current_user: dict = Depends(get_current_user)
):
    db = get_db()
    if db is None:
        raise HTTPException(status_code=500, detail="Database connection not available")
        
    user_id = str(current_user["_id"])
    active_goals = current_user.get("active_goals", []) or []
    
    # Extract app list and convert to dictionaries
    usage_records_dict = [item.model_dump() for item in payload.usage_records]
    
    # Save raw records to telemetry_raw mapping directly to the active user's id
    raw_records = []
    for item in payload.usage_records:
        doc = item.model_dump()
        doc["user_id"] = user_id
        doc["timestamp"] = datetime.utcnow()
        raw_records.append(doc)
        
    if raw_records:
        await db.telemetry_raw.insert_many(raw_records)
        
    # Calculate score using the real-time Pandas engine
    from backend.app.ai_engine.scoring import calculate_realtime_score
    score, sorted_apps = calculate_realtime_score(usage_records_dict, active_goals)
    
    current_date_str = datetime.utcnow().strftime("%Y-%m-%d")
    
    # Save the score and annotated app list under this specific user_id
    await db.user_app_usage.update_one(
        {"user_id": user_id, "date": current_date_str},
        {
            "$set": {
                "user_id": user_id,
                "date": current_date_str,
                "productivity_score": score,
                "apps": sorted_apps,
                "last_updated": datetime.utcnow()
            }
        },
        upsert=True
    )
    
    # Persist the calculated value into the daily_metrics collection under active user_id
    await db.daily_metrics.update_one(
        {"user_id": user_id, "date": current_date_str},
        {
            "$set": {
                "user_id": user_id,
                "date": current_date_str,
                "productivity_score": score,
                "last_updated": datetime.utcnow()
            }
        },
        upsert=True
    )
    
    # --- AI-Powered Per-App Distraction Alert ---
    # Get user's configured distraction limit (default 30 minutes)
    distraction_limit_minutes = current_user.get("distraction_limit_minutes", 30)
    distraction_limit_seconds = distraction_limit_minutes * 60

    trigger_distraction_alert = False
    alert_message = ""
    alerted_app_name = ""
    alerted_app_seconds = 0

    # Check EACH distraction app individually against the common limit
    distraction_apps = [app for app in sorted_apps if app.get("classification") == "Distraction"]
    
    # Find the worst offender (app with most time over the limit)
    worst_app = None
    worst_over_limit = 0
    for app in distraction_apps:
        app_secs = app.get("screen_time_seconds", 0)
        if app_secs > distraction_limit_seconds:
            over_limit = app_secs - distraction_limit_seconds
            if over_limit > worst_over_limit:
                worst_over_limit = over_limit
                worst_app = app

    if worst_app:
        trigger_distraction_alert = True
        alerted_app_name = worst_app.get("app_name") or worst_app.get("package_name", "an app")
        alerted_app_seconds = worst_app.get("screen_time_seconds", 0)
        usage_minutes = round(alerted_app_seconds / 60)

        # Call Gemini AI to generate personalized, goal-aware alert message
        try:
            from backend.app.llm_layer.gemini_client import generate_distraction_ai_recommendation
            alert_message = await generate_distraction_ai_recommendation(
                distracted_app=alerted_app_name,
                usage_minutes=usage_minutes,
                limit_minutes=distraction_limit_minutes,
                active_goals=active_goals
            )
        except Exception as e:
            logger.warning(f"Gemini distraction AI failed, using fallback: {e}")
            alert_message = (
                f"You've spent {usage_minutes} min on {alerted_app_name} today "
                f"({usage_minutes - distraction_limit_minutes} min over your {distraction_limit_minutes}-min limit). "
                f"Time to refocus on your goals!"
            )

        # Fire FCM push notification
        try:
            await send_push_notification(
                user_id=user_id,
                title="\u26a0\ufe0f You're Getting Distracted",
                body=alert_message,
                data={"screen": "Distraction"}
            )
        except Exception as e:
            logger.warning(f"Failed to fire FCM distraction alert: {e}")

    logger.info(
        f"[Telemetry Sync] user={user_id}, score={score}, "
        f"limit={distraction_limit_minutes}m, alert={trigger_distraction_alert}, "
        f"app={alerted_app_name or 'none'}"
    )

    return {
        "status": "success",
        "productivity_score": score,
        "apps": sorted_apps,
        "trigger_distraction_alert": trigger_distraction_alert,
        "alert_message": alert_message,
        "distraction_limit_minutes": distraction_limit_minutes,
        "alerted_app": alerted_app_name
    }
