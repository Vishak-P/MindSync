import asyncio
import os
import sys

# Ensure the root project directory is in the path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from motor.motor_asyncio import AsyncIOMotorClient
from backend.app.core.config import settings

async def main():
    client = AsyncIOMotorClient(settings.MONGODB_URL)
    db = client[settings.DB_NAME]
    
    # Fetch latest telemetry logs from telemetry_raw
    cursor = db.telemetry_raw.find().sort("timestamp", -1).limit(5)
    records = await cursor.to_list(length=5)
    
    print("====================================================")
    print("1. LATEST NATIVE TELEMETRY UPLOADS (MongoDB raw)")
    print("====================================================")
    if not records:
        print("No telemetry records found in 'telemetry_raw' collection.")
    else:
        for r in records:
            print(f"User: {r.get('user_id')}")
            print(f"  App Name : {r.get('app_name')}")
            print(f"  Package  : {r.get('package_name')}")
            print(f"  Duration : {r.get('screen_time_seconds')} seconds")
            print(f"  Opens    : {r.get('open_count')} times")
            print(f"  Timestamp: {r.get('timestamp')}")
            print("-" * 30)
            
    # Fetch user_app_usage scores
    cursor_usage = db.user_app_usage.find().sort("last_updated", -1).limit(2)
    usages = await cursor_usage.to_list(length=2)
    
    print("\n====================================================")
    print("2. COMPUTED DAILY PRODUCTIVITY METRICS (MongoDB stats)")
    print("====================================================")
    if not usages:
        print("No daily stats computed yet in 'user_app_usage' collection.")
    else:
        for u in usages:
            print(f"User: {u.get('user_id')}, Date: {u.get('date')}")
            print(f"  Productivity Score: {u.get('productivity_score')}/100")
            print(f"  Total Apps Logged : {len(u.get('apps', []))}")
            print("  Top 3 Active Apps:")
            for app in u.get('apps', [])[:3]:
                print(f"    - {app.get('app_name')} ({app.get('package_name')}): {app.get('screen_time_seconds')}s [{app.get('classification')}]")
            print("-" * 30)
            
    client.close()

if __name__ == "__main__":
    asyncio.run(main())
