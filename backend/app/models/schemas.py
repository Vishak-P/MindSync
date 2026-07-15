from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict, Any
from datetime import datetime

class UserSchedule(BaseModel):
    sleep_start: str = Field(default="22:00", description="HH:MM format for bed time")
    sleep_end: str = Field(default="07:00", description="HH:MM format for waking up")
    work_start: str = Field(default="09:00", description="HH:MM format for starting work/college")
    work_end: str = Field(default="17:00", description="HH:MM format for ending work/college")

class UserProfile(BaseModel):
    id: Optional[str] = Field(None, alias="_id")
    full_name: str = "MindSync User"
    email: EmailStr
    hashed_password: Optional[str] = None
    google_oauth_id: Optional[str] = None
    timezone: str = "UTC"
    schedule: UserSchedule = Field(default_factory=UserSchedule)
    active_goals: List[str] = Field(default_factory=list)
    gender: str = "female"
    app_analysis_permission: bool = False
    device_token: Optional[str] = None
    # Common distraction time limit in minutes (default 30 min)
    distraction_limit_minutes: int = 30

    model_config = {
        "populate_by_name": True,
        "json_schema_extra": {
            "example": {
                "full_name": "John Doe",
                "email": "user@mindsync.ai",
                "timezone": "America/New_York",
                "schedule": {
                    "sleep_start": "23:00",
                    "sleep_end": "07:00",
                    "work_start": "09:00",
                    "work_end": "17:00"
                },
                "active_goals": ["Reduce Late-night Screen Time", "Boost Coding Focus"],
                "gender": "female",
                "app_analysis_permission": False
            }
        }
    }

class ProfileUpdate(BaseModel):
    full_name: Optional[str] = None
    schedule: Optional[UserSchedule] = None
    active_goals: Optional[List[str]] = None
    gender: Optional[str] = None
    app_analysis_permission: Optional[bool] = None
    device_token: Optional[str] = None
    # User-configurable distraction time limit in minutes
    distraction_limit_minutes: Optional[int] = None

class UserRegister(BaseModel):
    full_name: str
    email: EmailStr
    password: str
    gender: str = "female"

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class GoogleLoginRequest(BaseModel):
    token: str

class Token(BaseModel):
    access_token: str
    token_type: str

class AppStats(BaseModel):
    package_name: str
    app_name: str
    screen_time_seconds: int
    open_count: int

class TelemetrySyncPayload(BaseModel):
    usage_records: List[AppStats]

class DailyMetrics(BaseModel):
    id: Optional[str] = Field(None, alias="_id")
    user_id: str
    date: str  # YYYY-MM-DD
    focus_score: int = 0
    learning_score: int = 0
    sleep_score: int = 0
    productivity_score: int = 0
    overall_sync_score: int = 0
    detected_patterns: List[str] = Field(default_factory=list)
    last_updated: datetime = Field(default_factory=datetime.utcnow)

    model_config = {
        "populate_by_name": True
    }

class HabitChallengeItem(BaseModel):
    id: Optional[str] = Field(None, alias="_id")
    user_id: str
    title: str
    type: str  # 'habit' or 'challenge'
    current_streak: int = 0
    status: str = "active"  # 'active', 'completed', 'joined'
    last_checkin: Optional[datetime] = None

    model_config = {
        "populate_by_name": True
    }

class ChatMessage(BaseModel):
    id: Optional[str] = Field(None, alias="_id")
    user_id: str
    session_id: str
    sender: str  # 'user' or 'ai'
    message_text: str
    context_snapshot: Optional[Dict[str, Any]] = None
    timestamp: datetime = Field(default_factory=datetime.utcnow)

    model_config = {
        "populate_by_name": True
    }

class ChatRequest(BaseModel):
    message_text: str
    session_id: Optional[str] = "default_session"
