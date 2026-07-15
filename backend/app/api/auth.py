from fastapi import APIRouter, Depends, HTTPException, status
from backend.app.models.schemas import UserRegister, UserLogin, GoogleLoginRequest, Token, ProfileUpdate, UserSchedule
from backend.app.api.telemetry import get_current_user_id, find_user_by_id
from backend.app.core.security import get_password_hash, verify_password, create_access_token, verify_google_oauth_token
from backend.app.services.db import get_db
from typing import Optional, List
import logging

router = APIRouter(prefix="/auth", tags=["Authentication"])
logger = logging.getLogger(__name__)

@router.post("/register", response_model=Token)
async def register(user_data: UserRegister):
    db = get_db()
    if db is None:
         raise HTTPException(status_code=500, detail="Database connection not available")
         
    # Validate unique email
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered"
        )
        
    hashed_pwd = await get_password_hash(user_data.password)
    user_doc = {
        "full_name": user_data.full_name,
        "email": user_data.email,
        "hashed_password": hashed_pwd,
        "google_oauth_id": None,
        "timezone": "UTC",
        "schedule": {
            "sleep_start": "22:00",
            "sleep_end": "07:00",
            "work_start": "09:00",
            "work_end": "17:00"
        },
        "active_goals": [],
        "gender": user_data.gender
    }
    
    result = await db.users.insert_one(user_doc)
    user_id = str(result.inserted_id)
    
    # Initialize basic goals and habits for new users to enrich dashboard experience
    initial_habits = [
        {"user_id": user_id, "title": "Maintain focus mode boundary", "type": "habit", "current_streak": 0, "status": "active", "last_checkin": None},
        {"user_id": user_id, "title": "No screen time before sleep", "type": "habit", "current_streak": 0, "status": "active", "last_checkin": None},
        {"user_id": user_id, "title": "Dedicated 30m learning block", "type": "habit", "current_streak": 0, "status": "active", "last_checkin": None}
    ]
    await db.habits.insert_many(initial_habits)
    
    token = create_access_token(data={"sub": user_id, "email": user_data.email})
    return {"access_token": token, "token_type": "bearer"}

@router.post("/login", response_model=Token)
async def login(credentials: UserLogin):
    db = get_db()
    if db is None:
         raise HTTPException(status_code=500, detail="Database connection not available")
         
    user = await db.users.find_one({"email": credentials.email})
    if not user or not user.get("hashed_password") or not await verify_password(credentials.password, user["hashed_password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
        
    user_id = str(user["_id"])
    token = create_access_token(data={"sub": user_id, "email": user["email"]})
    return {"access_token": token, "token_type": "bearer"}

@router.post("/google", response_model=Token)
async def google_login(payload: GoogleLoginRequest):
    db = get_db()
    if db is None:
         raise HTTPException(status_code=500, detail="Database connection not available")
         
    idinfo = verify_google_oauth_token(payload.token)
    if not idinfo:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid Google OAuth token"
        )
        
    email = idinfo["email"]
    google_id = idinfo["sub"]
    name = idinfo.get("name", "Google User")
    
    user = await db.users.find_one({"email": email})
    if not user:
        user_doc = {
            "full_name": name,
            "email": email,
            "hashed_password": None,
            "google_oauth_id": google_id,
            "timezone": "UTC",
            "schedule": {
                "sleep_start": "22:00",
                "sleep_end": "07:00",
                "work_start": "09:00",
                "work_end": "17:00"
            },
            "active_goals": []
        }
        result = await db.users.insert_one(user_doc)
        user_id = str(result.inserted_id)
        
        # Initialize basic habits for OAuth too
        initial_habits = [
            {"user_id": user_id, "title": "Maintain focus mode boundary", "type": "habit", "current_streak": 0, "status": "active", "last_checkin": None},
            {"user_id": user_id, "title": "No screen time before sleep", "type": "habit", "current_streak": 0, "status": "active", "last_checkin": None},
            {"user_id": user_id, "title": "Dedicated 30m learning block", "type": "habit", "current_streak": 0, "status": "active", "last_checkin": None}
        ]
        await db.habits.insert_many(initial_habits)
    else:
        if not user.get("google_oauth_id"):
            await db.users.update_one({"_id": user["_id"]}, {"$set": {"google_oauth_id": google_id}})
        user_id = str(user["_id"])
        
    token = create_access_token(data={"sub": user_id, "email": email})
    return {"access_token": token, "token_type": "bearer"}

@router.get("/me")
async def get_me(user_id: str = Depends(get_current_user_id)):
    db = get_db()
    if db is None:
        raise HTTPException(status_code=500, detail="Database connection not available")
    user = await find_user_by_id(db, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    return {
        "full_name": user.get("full_name", "MindSync User"),
        "email": user["email"],
        "schedule": user.get("schedule", {
            "sleep_start": "22:00",
            "sleep_end": "07:00",
            "work_start": "09:00",
            "work_end": "17:00"
        }),
        "active_goals": user.get("active_goals", []),
        "gender": user.get("gender", "female"),
        "app_analysis_permission": user.get("app_analysis_permission", False),
        "distraction_limit_minutes": user.get("distraction_limit_minutes", 30)
    }

@router.post("/profile")
async def update_profile(profile_data: ProfileUpdate, user_id: str = Depends(get_current_user_id)):
    db = get_db()
    if db is None:
        raise HTTPException(status_code=500, detail="Database connection not available")
    
    update_doc = {}
    if profile_data.full_name is not None:
        update_doc["full_name"] = profile_data.full_name
    if profile_data.schedule is not None:
        update_doc["schedule"] = profile_data.schedule.model_dump()
    if profile_data.active_goals is not None:
        update_doc["active_goals"] = profile_data.active_goals
    if profile_data.gender is not None:
        update_doc["gender"] = profile_data.gender
    if profile_data.app_analysis_permission is not None:
        update_doc["app_analysis_permission"] = profile_data.app_analysis_permission
    if profile_data.device_token is not None:
        update_doc["device_token"] = profile_data.device_token
    if profile_data.distraction_limit_minutes is not None:
        update_doc["distraction_limit_minutes"] = profile_data.distraction_limit_minutes
        
    if not update_doc:
        return {"status": "no updates applied"}
        
    try:
        from bson import ObjectId
        await db.users.update_one({"_id": ObjectId(user_id)}, {"$set": update_doc})
    except Exception:
        await db.users.update_one({"_id": user_id}, {"$set": update_doc})
        
    return {"status": "success", "updated_fields": list(update_doc.keys())}
