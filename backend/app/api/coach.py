from fastapi import APIRouter, Depends, HTTPException
from datetime import datetime
from backend.app.models.schemas import ChatRequest
from backend.app.services.db import get_db
from backend.app.api.telemetry import get_current_user_id
from backend.app.llm_layer.gemini_client import query_gemini_api
import logging

router = APIRouter(prefix="/coach", tags=["AI Coach"])
logger = logging.getLogger(__name__)

@router.get("/history")
async def get_chat_history(user_id: str = Depends(get_current_user_id), session_id: str = "default_session"):
    db = get_db()
    if db is None:
        raise HTTPException(status_code=500, detail="Database connection not available")
        
    cursor = db.chat_history.find({"user_id": user_id, "session_id": session_id}).sort("timestamp", 1)
    messages = await cursor.to_list(length=100)
    for m in messages:
        m["_id"] = str(m["_id"])
        m["timestamp"] = m["timestamp"].isoformat()
    return messages

@router.post("/chat")
async def coach_chat(payload: ChatRequest, user_id: str = Depends(get_current_user_id)):
    db = get_db()
    if db is None:
        raise HTTPException(status_code=500, detail="Database connection not available")
        
    current_date = datetime.utcnow().strftime("%Y-%m-%d")
    
    # Load today's metrics context
    metrics = await db.daily_metrics.find_one({"user_id": user_id, "date": current_date})
    if not metrics:
        metrics = {
            "focus_score": 80,
            "learning_score": 30,
            "sleep_score": 85,
            "productivity_score": 75,
            "overall_sync_score": 70,
            "detected_patterns": []
        }
    patterns = metrics.get("detected_patterns", [])
    
    # Query recent chat exchanges (last 10 messages)
    history_cursor = db.chat_history.find({
        "user_id": user_id,
        "session_id": payload.session_id
    }).sort("timestamp", -1).limit(10)
    history_docs = await history_cursor.to_list(length=10)
    history_docs.reverse()
    
    llm_history = []
    for doc in history_docs:
        role = "user" if doc["sender"] == "user" else "assistant"
        llm_history.append({"role": role, "content": doc["message_text"]})
        
    # Persist user message entry
    user_msg_doc = {
        "user_id": user_id,
        "session_id": payload.session_id,
        "sender": "user",
        "message_text": payload.message_text,
        "context_snapshot": {
            "focus_score": metrics.get("focus_score"),
            "sleep_score": metrics.get("sleep_score"),
            "overall_sync_score": metrics.get("overall_sync_score")
        },
        "timestamp": datetime.utcnow()
    }
    await db.chat_history.insert_one(user_msg_doc)
    
    # Call structured Gemini interface
    ai_response = await query_gemini_api(
        message_text=payload.message_text,
        metrics=metrics,
        patterns=patterns,
        history=llm_history
    )
    
    # Persist assistant response entry
    ai_msg_doc = {
        "user_id": user_id,
        "session_id": payload.session_id,
        "sender": "ai",
        "message_text": ai_response,
        "context_snapshot": None,
        "timestamp": datetime.utcnow()
    }
    await db.chat_history.insert_one(ai_msg_doc)
    
    return {
        "response": ai_response,
        "timestamp": ai_msg_doc["timestamp"].isoformat()
    }
