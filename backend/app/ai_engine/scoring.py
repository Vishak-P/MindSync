import pandas as pd
import numpy as np
from datetime import datetime, time
from typing import List, Dict, Any, Tuple
from sklearn.ensemble import IsolationForest
import logging
from backend.app.models.schemas import UserSchedule

logger = logging.getLogger(__name__)

def parse_time(t_str: str) -> time:
    """Parses a time string formatted as HH:MM into a datetime.time object."""
    try:
        parts = t_str.split(":")
        return time(int(parts[0]), int(parts[1]))
    except Exception:
        # Fallback to standard schedules
        return time(22, 0)

def is_time_in_range(t: time, start: time, end: time) -> bool:
    """Evaluates if time t is in boundary [start, end] supporting overnight shifts."""
    if start <= end:
        return start <= t <= end
    else: # Wrap around midnight (e.g. sleep 22:00 to 07:00)
        return t >= start or t <= end

def calculate_scores(
    telemetry: List[Dict[str, Any]], 
    schedule: UserSchedule,
    historical_metrics: List[Dict[str, Any]] = None,
    user: Dict[str, Any] = None
) -> Tuple[Dict[str, int], List[str]]:
    """
    Analyzes telemetry datasets via Pandas, calculating metric averages
    and evaluating deviation outliers using an Isolation Forest.
    Handles fallbacks for missing app categories by injecting default 0 values.
    """
    default_scores = {
        "focus_score": 100,
        "learning_score": 0,
        "sleep_score": 100,
        "productivity_score": 100,
        "overall_sync_score": 100
    }
    
    if not telemetry:
        return default_scores, []
        
    df = pd.DataFrame(telemetry)
    
    # Check for empty dataframe after parsing
    if df.empty:
        return default_scores, []
        
    # Standardize columns to avoid missing field errors
    for col in ['app_category', 'duration_seconds', 'timestamp']:
        if col not in df.columns:
            if col == 'duration_seconds':
                df[col] = 0
            elif col == 'app_category':
                df[col] = 'Productivity'
            else:
                df[col] = datetime.now(timezone.utc)
                
    df['duration_seconds'] = df['duration_seconds'].fillna(0).astype(float)
    df['app_category'] = df['app_category'].fillna('Productivity').astype(str)
    
    # Group category sums and default missing ones to 0 to prevent KeyError
    category_sums = df.groupby('app_category')['duration_seconds'].sum().to_dict()
    for cat in ['Focus', 'Learning', 'Sleep', 'Productivity', 'Distraction', 'Social', 'Entertainment', 'Game']:
        if cat not in category_sums:
            category_sums[cat] = 0.0
            
    # Ensure standard datetime formats
    df['timestamp'] = pd.to_datetime(df['timestamp'], utc=True)
    df['time_obj'] = df['timestamp'].dt.time
    
    # Schedule parameters
    sleep_start = parse_time(schedule.sleep_start)
    sleep_end = parse_time(schedule.sleep_end)
    work_start = parse_time(schedule.work_start)
    work_end = parse_time(schedule.work_end)
    
    # 1. Sleep Scoring
    sleep_usage = df[df['time_obj'].apply(lambda x: is_time_in_range(x, sleep_start, sleep_end))]
    sleep_sec = sleep_usage['duration_seconds'].sum() if not sleep_usage.empty else 0.0
    # Penalty of 1 point per 60 seconds (1 minute) of screen time during sleep hours
    sleep_score = max(0, min(100, int(100 - (sleep_sec / 60))))
    
    # 2. Focus Scoring (Only counted during Work Hours)
    work_usage = df[df['time_obj'].apply(lambda x: is_time_in_range(x, work_start, work_end))]
    if work_usage.empty:
        focus_score = 100
    else:
        work_sums = work_usage.groupby('app_category')['duration_seconds'].sum().to_dict()
        for cat in ['Focus', 'Learning', 'Sleep', 'Productivity', 'Distraction', 'Social', 'Entertainment', 'Game']:
            if cat not in work_sums:
                work_sums[cat] = 0.0
                
        productive_time = work_sums['Focus'] + work_sums['Productivity'] + work_sums['Learning']
        distraction_time = work_sums['Distraction'] + work_sums['Social'] + work_sums['Entertainment'] + work_sums['Game']
        total_time = productive_time + distraction_time
        
        if total_time == 0:
            focus_score = 100
        else:
            focus_score = max(0, min(100, int((productive_time / total_time) * 100)))
            
    # 3. Learning Score (Daily aggregate target: 60 minutes)
    learning_score = min(100, int((category_sums['Learning'] / 3600) * 100))
    
    # 4. Productivity Score (Daily overall ratio of productive vs distracting)
    total_prod_sec = category_sums['Focus'] + category_sums['Productivity'] + category_sums['Learning']
    total_dist_sec = category_sums['Distraction'] + category_sums['Social'] + category_sums['Entertainment'] + category_sums['Game']
    
    total_usage = total_prod_sec + total_dist_sec
    if total_usage == 0:
        productivity_score = 100
    else:
        productivity_score = max(0, min(100, int((total_prod_sec / total_usage) * 100)))
        
    # Overall Sync Score
    overall_sync_score = int((focus_score * 0.3) + (sleep_score * 0.3) + (productivity_score * 0.2) + (learning_score * 0.2))
    
    # Outlier Tracking & Rules
    detected_patterns = []
    
    # Check for Goal Deviation rule
    active_goals = []
    if user:
        active_goals = user.get("active_goals", []) or user.get("goals", []) or []
    lower_goals = [g.lower() for g in active_goals]
    
    has_limit_social_goal = any("limit social" in g or "reduce social" in g or "distraction" in g for g in lower_goals)
    
    has_goal_deviation = False
    for _, row in df.iterrows():
        cat = row['app_category']
        duration = row['duration_seconds']
        if (cat == "Social" or cat == "Distraction") and has_limit_social_goal:
            if duration > 0:
                has_goal_deviation = True
                
    if has_goal_deviation:
        detected_patterns.append("Goal Deviation")
        logger.info(f"[Goal Deviation]: Isolated distraction apps while having distraction goals for user {user.get('_id') if user else 'Unknown'}")
        
    # 1. Compulsive App Checking Anomaly check
    if 'open_count' in df.columns:
        df['open_count'] = df['open_count'].fillna(0).astype(int)
        package_opens = df.groupby('app_package_name')['open_count'].sum()
        if (package_opens > 40).any():
            detected_patterns.append("Compulsive App Checking Anomaly")
            logger.info("[Anomaly Detected]: Compulsive App Checking Anomaly (app opened > 40 times)")
            
    # 2. Goal Deficit Anomaly check
    has_focus_goal = any("focus" in g or "code" in g or "learn" in g or "product" in g for g in lower_goals)
    if has_focus_goal:
        focus_learning_sec = category_sums.get('Focus', 0.0) + category_sums.get('Learning', 0.0) + category_sums.get('Productivity', 0.0)
        distraction_sec = category_sums.get('Distraction', 0.0) + category_sums.get('Social', 0.0) + category_sums.get('Entertainment', 0.0) + category_sums.get('Game', 0.0)
        if focus_learning_sec < 600 and distraction_sec > 7200:
            detected_patterns.append("Goal Deficit Anomaly")
            logger.info("[Anomaly Detected]: Goal Deficit Anomaly (very low productive usage with high distractions)")
    
    # Standard warning rules
    if sleep_sec > 600:
        detected_patterns.append("Late-night scrolling detected")
    if not work_usage.empty:
        dist_work_sec = work_usage[work_usage['app_category'].isin(['Distraction', 'Social', 'Entertainment', 'Game'])].get('duration_seconds', pd.Series([0])).sum()
        if dist_work_sec > 1200:
            detected_patterns.append("Focus session broken")
    if df['duration_seconds'].sum() > 21600:
        detected_patterns.append("High screen time warning")
        
    # Isolation Forest Outlier Tracking
    baseline_days = []
    if historical_metrics and len(historical_metrics) >= 5:
        for metric in historical_metrics:
            baseline_days.append([
                metric.get("focus_score", 85),
                metric.get("sleep_score", 80),
                metric.get("productivity_score", 80),
                metric.get("learning_score", 30)
            ])
    else:
        baseline_days = [
            [85, 90, 80, 40],
            [90, 95, 85, 50],
            [75, 80, 70, 20],
            [95, 90, 90, 60],
            [80, 85, 75, 30],
            [88, 92, 85, 45],
            [70, 75, 65, 10],
        ]
        
    current_day = [focus_score, sleep_score, productivity_score, learning_score]
    all_samples = baseline_days + [current_day]
    
    try:
        clf = IsolationForest(contamination=0.15, random_state=42)
        clf.fit(all_samples)
        prediction = clf.predict([current_day])
        
        if prediction[0] == -1:
            avg_baseline = np.mean(baseline_days, axis=0)
            deviations = avg_baseline - current_day
            worst_index = np.argmax(deviations)
            
            if worst_index == 0:
                detected_patterns.append("Work hours focus breach")
            elif worst_index == 1:
                detected_patterns.append("Sleep cycle disruption flagged")
            elif worst_index == 2:
                detected_patterns.append("Severe productivity dip")
            elif worst_index == 3:
                detected_patterns.append("Sudden drop in learning engagement")
    except Exception as e:
        logger.warning(f"IsolationForest exception: {e}")
        
    detected_patterns = list(set(detected_patterns))
    
    scores = {
        "focus_score": focus_score,
        "learning_score": learning_score,
        "sleep_score": sleep_score,
        "productivity_score": productivity_score,
        "overall_sync_score": overall_sync_score
    }
    
    return scores, detected_patterns

def calculate_realtime_score(
    usage_records: List[Dict[str, Any]], 
    active_goals: List[str]
) -> Tuple[int, List[Dict[str, Any]]]:
    if not usage_records:
        return 100, []
        
    df = pd.DataFrame(usage_records)
    
    # Classify each package
    focus_packages = ["com.duolingo", "com.slack", "com.github", "com.vscode.remote", "com.coursera.app"]
    social_packages = [
        "com.instagram.android", 
        "com.zhiliaoapp.musically", 
        "com.facebook.katana", 
        "com.google.android.youtube",
        "com.google.android.apps.youtube.music",
        "com.snapchat.android",
        "com.whatsapp",
        "com.sec.android.gallery3d",
        "com.android.gallery3d",
        "org.videolan.vlc",
        "com.mxtech.videoplayer.ad",
        "com.netflix.mediaclient",
        "com.amazon.avod.thirdpartyclient"
    ]
    
    def get_classification(pkg: str) -> str:
        if pkg in focus_packages:
            return "Education"
        elif pkg in social_packages:
            return "Distraction"
        else:
            return "Neutral"
            
    df['classification'] = df['package_name'].apply(get_classification)
    df['screen_time_seconds'] = df['screen_time_seconds'].fillna(0).astype(float)
    df['open_count'] = df['open_count'].fillna(0).astype(int)
    
    # Base score
    score = 100
    
    # Goals check
    goals_lower = [g.lower() for g in active_goals]
    has_limit_social = any("limit social" in g for g in goals_lower)
    has_learn_rn = any("learn react native" in g for g in goals_lower)
    
    # Calculate Distraction deduction
    if has_limit_social:
        distraction_time = df[df['classification'] == 'Distraction']['screen_time_seconds'].sum()
        # For every 15 minutes (900 seconds), deduct 10 points
        deductions = int(distraction_time // 900) * 10
        score -= deductions
        
    # Calculate Education addition
    if has_learn_rn:
        education_time = df[df['classification'] == 'Education']['screen_time_seconds'].sum()
        # For every 20 minutes (1200 seconds), add 5 points
        additions = int(education_time // 1200) * 5
        score += additions
        
    # Cap score
    score = max(0, min(100, score))
    
    # Sort by screen time descending
    df_sorted = df.sort_values(by='screen_time_seconds', ascending=False)
    annotated_apps = df_sorted.to_dict(orient='records')
    
    return score, annotated_apps
