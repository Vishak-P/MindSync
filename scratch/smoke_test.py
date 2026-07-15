import requests
import sys

BASE_URL = "http://localhost:8000"

def run_smoke_test():
    print("====================================================")
    print("      MINDSYNC API GATEWAY SMOKE TEST               ")
    print("====================================================")
    
    # 1. Register a test user
    print("[1/7] Testing Register User...")
    email = "smoketest2@mindsync.ai"
    password = "SecurePassword123!"
    register_payload = {
        "email": email,
        "password": password,
        "full_name": "Smoke Test",
        "gender": "male",
        "goals": ["limit social media", "boost focus"]
    }
    
    reg_resp = requests.post(f"{BASE_URL}/api/v1/auth/register", json=register_payload)
    if reg_resp.status_code in [200, 201]:
        print("  -> Success: Test user registered successfully.")
    elif reg_resp.status_code == 400 or "already exists" in reg_resp.text:
        print("  -> Info: Test user already exists, proceeding to login.")
    else:
        print(f"  -> FAIL: Register failed with status {reg_resp.status_code}: {reg_resp.text}")
        sys.exit(1)
        
    # 2. Login to get JWT Token
    print("[2/7] Testing Login User...")
    login_data = {
        "email": email,
        "password": password
    }
    login_resp = requests.post(f"{BASE_URL}/api/v1/auth/login", json=login_data)
    if login_resp.status_code == 200:
        token = login_resp.json().get("access_token")
        headers = {"Authorization": f"Bearer {token}"}
        print("  -> Success: Login completed successfully. JWT secured.")
    else:
        print(f"  -> FAIL: Login failed with status {login_resp.status_code}: {login_resp.text}")
        sys.exit(1)
        
    # 3. Get Current User info
    print("[3/7] Testing Fetch Session Auth Profile...")
    me_resp = requests.get(f"{BASE_URL}/api/v1/auth/me", headers=headers)
    if me_resp.status_code == 200:
        me_data = me_resp.json()
        print(f"  -> Success: Session user validated as {me_data.get('email')}.")
    else:
        print(f"  -> FAIL: Auth profile fetch failed with status {me_resp.status_code}")
        sys.exit(1)
        
    # 4. Telemetry Sync
    print("[4/7] Testing Telemetry Sync Payload...")
    sync_payload = {
        "usage_records": [
            {"package_name": "com.instagram.android", "app_name": "Instagram", "screen_time_seconds": 1800, "open_count": 12},
            {"package_name": "com.slack", "app_name": "Slack", "screen_time_seconds": 3600, "open_count": 24},
            {"package_name": "com.duolingo", "app_name": "Duolingo", "screen_time_seconds": 1200, "open_count": 4}
        ]
    }
    sync_resp = requests.post(f"{BASE_URL}/api/v1/telemetry/sync", json=sync_payload, headers=headers)
    if sync_resp.status_code == 200:
        sync_data = sync_resp.json()
        print(f"  -> Success: Telemetry parsed. Productivity Score: {sync_data.get('productivity_score')}/100.")
    else:
        print(f"  -> FAIL: Telemetry sync failed with status {sync_resp.status_code}: {sync_resp.text}")
        sys.exit(1)
        
    # 5. Fetch Dashboard
    print("[5/7] Testing Dashboard Retrieval...")
    dash_resp = requests.get(f"{BASE_URL}/api/v1/dashboard", headers=headers)
    if dash_resp.status_code == 200:
        dash_data = dash_resp.json()
        print(f"  -> Success: Dashboard loaded. Streaks count: {len(dash_data.get('habits', []))}.")
        habits = dash_data.get("habits", [])
    else:
        print(f"  -> FAIL: Dashboard retrieval failed with status {dash_resp.status_code}")
        sys.exit(1)
        
    # 6. Fetch Wellness Coach History and Send Message
    print("[6/7] Testing AI Coach History and Chat...")
    coach_history_resp = requests.get(f"{BASE_URL}/api/v1/coach/history", headers=headers)
    if coach_history_resp.status_code == 200:
        print("  -> Success: AI Coach history retrieved successfully.")
    else:
        print(f"  -> FAIL: AI Coach history failed with status {coach_history_resp.status_code}")
        sys.exit(1)
        
    chat_payload = {
        "message_text": "How can I improve my productivity today?",
        "session_id": "default_session"
    }
    chat_resp = requests.post(f"{BASE_URL}/api/v1/coach/chat", json=chat_payload, headers=headers)
    if chat_resp.status_code == 200:
        chat_data = chat_resp.json()
        print(f"  -> Success: AI Coach response received: '{chat_data.get('response')[:50]}...'")
    else:
        print(f"  -> FAIL: AI Coach messaging failed with status {chat_resp.status_code}: {chat_resp.text}")
        sys.exit(1)
        
    # 7. Habit Check-in
    if habits:
        print("[7/7] Testing Habit Streak Check-in...")
        habit_id = habits[0].get("_id")
        checkin_resp = requests.post(f"{BASE_URL}/api/v1/habits/checkin", json={"habit_id": habit_id}, headers=headers)
        if checkin_resp.status_code == 200:
            print("  -> Success: Habit check-in finalized.")
        else:
            print(f"  -> FAIL: Habit check-in failed with status {checkin_resp.status_code}")
            sys.exit(1)
    else:
        print("[7/7] Testing Habit Streak Check-in... (Skipped: No active habits in DB)")
        
    print("\n====================================================")
    print("      SMOKE TEST SUMMARY: 100% GREEN (ALL PASSED)   ")
    print("====================================================")

if __name__ == "__main__":
    run_smoke_test()
