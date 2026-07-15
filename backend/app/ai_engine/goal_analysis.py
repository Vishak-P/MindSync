import pandas as pd
from typing import List, Dict, Any

def analyze_goals_alignment(telemetry_data: List[Dict[str, Any]], active_goals: List[str]) -> List[Dict[str, Any]]:
    """
    Analyzes app telemetry usage datasets using Pandas to evaluate alignment or conflict with user active goals.
    """
    if not telemetry_data:
        return []
        
    df = pd.DataFrame(telemetry_data)
    
    # Check if necessary columns are present
    if "app_category" not in df.columns or "duration_seconds" not in df.columns:
        return []
        
    # Group by app name/package and category to aggregate duration in seconds
    grouped = df.groupby(["app_package_name", "app_category"]).agg({
        "duration_seconds": "sum",
        "app_name": "first" if "app_name" in df.columns else "last"
    }).reset_index()
    
    suggestions = []
    
    # Convert goals list to lowercase for matching
    lower_goals = [g.lower() for g in active_goals]
    
    has_social_limit_goal = any("social" in g or "screen" in g or "distract" in g or "feed" in g or "rest" in g for g in lower_goals)
    has_productivity_goal = any("code" in g or "learn" in g or "focus" in g or "product" in g for g in lower_goals)
    
    for _, row in grouped.iterrows():
        app_package = row["app_package_name"]
        category = row["app_category"]
        duration = row["duration_seconds"]
        app_name = row.get("app_name") or app_package.split(".")[-1].title()
        
        # Handle cases where app name was not sent or resolved properly
        if not app_name or app_name == "Nan" or str(app_name).lower() == "nan":
            app_name = app_package.split(".")[-1].title()
            
        # Format duration to human readable
        mins = int(duration // 60)
        hours = round(duration / 3600, 1)
        
        status = "Neutral"
        feedback = ""
        
        # 1. Productivity / Education / Learning Aligned check
        if category in ["Productivity", "Education", "Learning", "Focus"]:
            # If usage is significant (> 15 minutes) and matches productivity goals
            if duration > 900:
                if has_productivity_goal:
                    status = "Aligned"
                    matching_goal = next((g for g in active_goals if any(x in g.lower() for x in ["code", "learn", "focus", "product"])), "Boost Focus")
                    feedback = f"You spent {mins}m on {app_name} today, which aligns with your goal to '{matching_goal}'. Keep up the great work!"
                else:
                    status = "Aligned"
                    feedback = f"Productive app usage on {app_name} detected. Healthy digital alignment!"
        
        # 2. Social / Entertainment / Distraction Conflict check
        elif category in ["Social", "Entertainment", "Distraction"]:
            # Conflict if usage is high (> 1 hour) and user wants to limit social media
            if duration > 3600:
                if has_social_limit_goal:
                    status = "Conflict"
                    matching_goal = next((g for g in active_goals if any(x in g.lower() for x in ["social", "screen", "distract", "feed", "rest"])), "Limit Social Distractions")
                    feedback = f"You spent {hours}h on {app_name} today, which conflicts with your goal to '{matching_goal}'. Consider locking this app."
                else:
                    status = "Conflict"
                    feedback = f"High usage of {hours}h on {app_name} detected. Consider configuring focus boundaries."
                    
        if status in ["Aligned", "Conflict"]:
            suggestions.append({
                "app_name": app_name,
                "app_package_name": app_package,
                "app_category": category,
                "duration_seconds": int(duration),
                "status": status,
                "feedback": feedback
            })
            
    return suggestions
