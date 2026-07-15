import os
import logging
from typing import List
from google import genai
from backend.app.core.config import settings

logger = logging.getLogger(__name__)

# Initialize unified genai client
client = None

def get_gemini_client():
    global client
    if client is None:
        api_key = settings.GEMINI_API_KEY or os.getenv("GEMINI_API_KEY")
        if api_key:
            try:
                # Initialize unified client using google-genai library
                client = genai.Client(api_key=api_key)
                logger.info("Initialized Google GenAI Gemini Client successfully.")
            except Exception as e:
                logger.error(f"Failed to initialize Gemini Client: {e}")
        else:
            logger.warning("GEMINI_API_KEY environment variable is not defined.")
    return client

async def generate_gemini_suggestions(
    focus_score: int,
    learning_score: int,
    sleep_score: int,
    productivity_score: int,
    overall_sync_score: int,
    active_goals: List[str],
    flagged_anomalies: List[str]
) -> str:
    """
    Takes Tier 1 model scores, goals, and anomalies, and queries the gemini-2.5-flash model
    to return 2-3 concise, actionable productivity recommendations in markdown format.
    """
    g_client = get_gemini_client()
    if not g_client:
        logger.warning("Gemini Client not initialized. Returning mock AI suggestions.")
        return get_mock_suggestions(flagged_anomalies)

    prompt = f"""
    Focus Score: {focus_score}/100
    Learning Score: {learning_score}/100
    Sleep Score: {sleep_score}/100
    Productivity Score: {productivity_score}/100
    Overall Sync Score: {overall_sync_score}/100
    Active Goals: {", ".join(active_goals) if active_goals else "None"}
    Flagged Anomalies: {", ".join(flagged_anomalies) if flagged_anomalies else "None"}
    """

    system_prompt = (
        "You are an empathetic, data-driven productivity assistant for MindSync AI. "
        "Analyze the following ML metrics and anomalies. Write 2-3 concise, actionable bullet points "
        "directly addressing the anomalies and alignment with the active goals. "
        "Keep it brief and encouraging. Do not hallucinate data."
    )

    try:
        logger.info(f"[Gemini Client]: Generating content via gemini-2.5-flash model. Input: {flagged_anomalies}")
        # Call model generate content
        response = g_client.models.generate_content(
            model="gemini-2.5-flash",
            contents=f"{system_prompt}\n\nHere is the user telemetry summary:\n{prompt}"
        )
        logger.info(f"[Gemini Client success]: Content successfully generated.")
        return response.text
    except Exception as e:
        logger.error(f"Error querying Gemini API: {e}. Falling back to mockup recommendations.", exc_info=True)
        return get_mock_suggestions(flagged_anomalies)

def get_mock_suggestions(anomalies: List[str]) -> str:
    bullets = []
    if "Compulsive App Checking Anomaly" in anomalies:
        bullets.append("• We noticed compulsive checking patterns today (Instagram opened > 40 times). Try turning off non-urgent app notifications or utilizing a 25-minute Focus block.")
    if "Goal Deficit Anomaly" in anomalies:
        bullets.append("• Productivity drop detected relative to your active goals. Close social apps and allocate a 15-minute dedicated learning session.")
    if "Late-night scrolling detected" in anomalies:
        bullets.append("• Mobile usage past midnight identified. Wind down 30 minutes before bed without screens to protect sleep hygiene.")
        
    if not bullets:
        bullets.append("• Great job maintaining focus boundaries today! Keep up the balanced screen time usage.")
        bullets.append("• Continue targeting your daily learning blocks to build momentum.")
        
    return "\n".join(bullets)


async def generate_distraction_ai_recommendation(
    distracted_app: str,
    usage_minutes: int,
    limit_minutes: int,
    active_goals: List[str]
) -> str:
    """
    Generates a real-time, goal-aware distraction alert recommendation using Gemini AI.
    Called when a user exceeds their configured common time limit on any distraction app.
    Falls back to a rule-based message if Gemini is unavailable.
    """
    g_client = get_gemini_client()
    
    goals_text = ", ".join(active_goals) if active_goals else "personal growth and productivity"
    
    if not g_client:
        # Fallback: rule-based message aligned with goals
        return _get_fallback_distraction_message(distracted_app, usage_minutes, limit_minutes, active_goals)
    
    system_prompt = (
        "You are MindSync AI, a calm, empathetic productivity coach embedded in a wellness app. "
        "The user has exceeded their distraction time limit on a specific app. "
        "Write a SHORT, warm, motivating push notification body (max 2 sentences, no emojis in body). "
        "Be specific about their goals. Do not mention 'AI' or 'MindSync AI' in the message body. "
        "End with a specific, concrete learning or productivity action they can take RIGHT NOW based on their goals."
    )
    
    user_prompt = (
        f"App used: {distracted_app}\n"
        f"Time spent today: {usage_minutes} minutes (limit: {limit_minutes} minutes)\n"
        f"User's active goals: {goals_text}\n"
        "Write the notification body:"
    )
    
    try:
        logger.info(f"[Gemini Distraction AI]: Generating recommendation for {distracted_app} ({usage_minutes}m used, {limit_minutes}m limit).")
        response = g_client.models.generate_content(
            model="gemini-2.5-flash",
            contents=f"{system_prompt}\n\n{user_prompt}"
        )
        recommendation = response.text.strip()
        logger.info(f"[Gemini Distraction AI]: Recommendation generated successfully.")
        return recommendation
    except Exception as e:
        logger.error(f"[Gemini Distraction AI]: Error querying Gemini: {e}. Falling back to rule-based.")
        return _get_fallback_distraction_message(distracted_app, usage_minutes, limit_minutes, active_goals)


def _get_fallback_distraction_message(
    distracted_app: str,
    usage_minutes: int,
    limit_minutes: int,
    active_goals: List[str]
) -> str:
    """Rule-based fallback when Gemini AI is unavailable."""
    goals_lower = [g.lower() for g in active_goals]
    
    action = "work on your personal growth"
    if any("react" in g or "coding" in g or "code" in g or "developer" in g for g in goals_lower):
        action = "open your code editor and build something for 20 minutes"
    elif any("learn" in g or "study" in g or "course" in g or "book" in g for g in goals_lower):
        action = "jump into your study session — even 15 minutes makes a difference"
    elif any("sleep" in g or "rest" in g or "night" in g for g in goals_lower):
        action = "put the phone down and prepare for a restful night"
    elif any("fitness" in g or "gym" in g or "health" in g or "exercise" in g for g in goals_lower):
        action = "step away from the screen and do a quick workout or stretch"
    elif any("social" in g or "limit" in g or "reduce" in g for g in goals_lower):
        action = "close this app and complete your daily challenge"
    elif active_goals:
        action = f"focus on: {active_goals[0]}"
    
    return (
        f"You've spent {usage_minutes} minutes on {distracted_app} today — {usage_minutes - limit_minutes} minutes over your limit. "
        f"Take a breath and {action}."
    )


async def query_gemini_api(
    message_text: str,
    metrics: dict,
    patterns: list,
    history: list = None
) -> str:
    """
    Sends the metrics context and user query to the Gemini API using google-genai library.
    If the GEMINI_API_KEY is not configured, it falls back to a high-quality mock response.
    """
    g_client = get_gemini_client()
    if not g_client:
        logger.warning("Gemini Client not initialized. Returning mock coach response.")
        from backend.app.llm_layer.claude_client import generate_mock_coach_response
        return generate_mock_coach_response(message_text, metrics, patterns)

    history_str = ""
    if history:
        for h in history:
            role_name = "User" if h["role"] == "user" else "AI Coach"
            history_str += f"{role_name}: {h['content']}\n"

    system_prompt = (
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
        "3. Address anomalies explicitly.\n"
        "4. Be concise and motivational. Keep answers under 3-4 paragraphs."
    )

    full_content = f"{system_prompt}\n\n"
    if history_str:
        full_content += f"Conversation History:\n{history_str}\n"
    full_content += f"User: {message_text}\nAI Coach:"

    try:
        logger.info(f"[Gemini Client]: Chat query via gemini-2.5-flash model.")
        response = g_client.models.generate_content(
            model="gemini-2.5-flash",
            contents=full_content
        )
        logger.info(f"[Gemini Client success]: Chat reply successfully generated.")
        return response.text
    except Exception as e:
        logger.error(f"Error querying Gemini chat API: {e}", exc_info=True)
        from backend.app.llm_layer.claude_client import generate_mock_coach_response
        return generate_mock_coach_response(message_text, metrics, patterns)
