import httpx
import logging
from typing import Dict, Any, List, Optional
from backend.app.core.config import settings

logger = logging.getLogger(__name__)

def build_system_prompt(metrics: Dict[str, Any], patterns: List[str]) -> str:
    return (
        "You are the MindSync AI Coach, a premium mental well-being and productivity assistant. "
        "Your responses must be grounded strictly on the user's latest daily device usage metrics: "
        f"Overall Sync Score: {metrics.get('overall_sync_score', 70)}/100, "
        f"Focus Score: {metrics.get('focus_score', 80)}/100, "
        f"Learning Score: {metrics.get('learning_score', 50)}/100, "
        f"Sleep Score: {metrics.get('sleep_score', 75)}/100, "
        f"Productivity Score: {metrics.get('productivity_score', 70)}/100. "
        f"Detected anomalies or patterns: {', '.join(patterns) if patterns else 'None flagged'}.\n"
        "Instructions:\n"
        "1. Anchor all advice directly to these scores. Do not make up fake metrics.\n"
        "2. Provide highly actionable, empathetic, and premium insights.\n"
        "3. Address anomalies explicitly (e.g. if 'Late-night scrolling detected' is present, offer sleep hygiene guidelines).\n"
        "4. Be concise and motivational. Keep answers under 3-4 paragraphs."
    )

async def query_claude_api(
    message_text: str,
    metrics: Dict[str, Any],
    patterns: List[str],
    history: List[Dict[str, str]] = None
) -> str:
    """
    Sends the metrics context and user query to the Anthropic Claude API.
    If the ANTHROPIC_API_KEY is not configured, it generates a high-quality mock response
    incorporating the user's specific data points.
    """
    system_prompt = build_system_prompt(metrics, patterns)
    
    if not settings.ANTHROPIC_API_KEY:
        logger.info("Claude API Key missing, generating custom simulated context-aware response.")
        return generate_mock_coach_response(message_text, metrics, patterns)
        
    url = "https://api.anthropic.com/v1/messages"
    headers = {
        "x-api-key": settings.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
    }
    
    # Prepare messages payload
    messages = []
    if history:
        for h in history:
            messages.append({"role": h["role"], "content": h["content"]})
    
    messages.append({"role": "user", "content": message_text})
    
    payload = {
        "model": "claude-3-haiku-20240307",
        "max_tokens": 1024,
        "system": system_prompt,
        "messages": messages,
    }
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(url, headers=headers, json=payload)
            if response.status_code == 200:
                result = response.json()
                return result["content"][0]["text"]
            else:
                logger.error(f"Claude API returned status {response.status_code}: {response.text}")
                return (
                    f"I had trouble connecting to my AI core (Status {response.status_code}). "
                    f"However, reviewing your telemetry: your Overall Sync Score is {metrics.get('overall_sync_score')}/100. "
                    "Let's focus on keeping distraction apps closed during your work block!"
                )
    except Exception as e:
        logger.error(f"Claude connection error: {e}")
        return generate_mock_coach_response(message_text, metrics, patterns)

def generate_mock_coach_response(query: str, metrics: Dict[str, Any], patterns: List[str]) -> str:
    """
    A context-aware simulation helper that acts like Claude, speaking about user metrics.
    """
    overall = metrics.get('overall_sync_score', 70)
    focus = metrics.get('focus_score', 80)
    sleep = metrics.get('sleep_score', 75)
    learning = metrics.get('learning_score', 50)
    prod = metrics.get('productivity_score', 70)
    
    query_lower = query.lower()
    
    if "sleep" in query_lower or "night" in query_lower:
        response = (
            f"Based on your device telemetry, your **Sleep Score is {sleep}/100**. "
        )
        if "Late-night scrolling detected" in patterns:
            response += (
                "I detected that you were scrolling through apps during your scheduled sleep time. "
                "This screen time disrupts melatonin production and impacts your focus the next day.\n\n"
                "**Action Plan:**\n"
                "1. Try setting your screen time block to begin 30 minutes before your bed time.\n"
                "2. Let's aim to put the phone in another room or turn on 'Silent Mode' by your bed time.\n"
                "Shall we set a sleep boundary challenge for tonight?"
            )
        else:
            response += (
                "Your sleep pattern looks solid! No midnight usage was flagged. "
                "Keep keeping the phone away during your rest window to maintain this streak."
            )
        return response
        
    elif "focus" in query_lower or "work" in query_lower or "study" in query_lower or "productive" in query_lower:
        response = (
            f"Analyzing your work metrics, your **Focus Score is {focus}/100** and overall **Productivity is {prod}/100**.\n\n"
        )
        if "Focus session broken" in patterns:
            response += (
                "I noticed that you encountered distraction app logs (like social media or video apps) "
                "right during your designated work hours. This constant context switching dilutes focus.\n\n"
                "**Recommendation:**\n"
                "Use the **Focus Mode** tab in the app to lock distractions for 25-minute blocks. "
                "It will mute notifications and give you a visual timer to build focus momentum. "
                "Would you like to start a Focus session now?"
            )
        else:
            response += (
                "You are maintaining excellent focus alignment! Your productive app duration is high. "
                "Consider setting a 50-minute Focus block to tackle your hardest work segment today."
            )
        return response

    elif "score" in query_lower or "metrics" in query_lower or "overall" in query_lower:
        return (
            f"Here is your current MindSync Health Checkup:\n\n"
            f"• **Overall Sync Score**: {overall}/100\n"
            f"• **Focus**: {focus}/100 (Work hours productivity)\n"
            f"• **Sleep Hygiene**: {sleep}/100 (Rest alignment)\n"
            f"• **Learning**: {learning}/100 (Personal growth activity)\n"
            f"• **Daily Productivity**: {prod}/100\n\n"
            f"**Key Pattern Flags**: {', '.join(patterns) if patterns else 'All healthy! No anomalies'}.\n\n"
            "To boost your overall score, I recommend starting with your lowest metric. What area shall we optimize first?"
        )
        
    else:
        # General response
        patterns_str = f"Specifically, I've flagged: {', '.join(patterns)}" if patterns else "No abnormal usage patterns are flagged today."
        return (
            f"Hello! I am your MindSync AI Coach. Looking at your telemetry, your **Overall Sync Score is {overall}/100**. "
            f"Your focus stands at {focus}/100 and sleep is at {sleep}/100. {patterns_str}\n\n"
            "I'm here to help you design a balanced routine, limit digital noise, and build solid habits. "
            "What's on your mind? You can ask me about sleep hygiene, focus strategies, or review your metrics."
        )
