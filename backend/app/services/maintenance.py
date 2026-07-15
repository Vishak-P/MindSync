import asyncio
import logging
from datetime import datetime, timedelta, timezone
from backend.app.services.db import get_db
from backend.app.api.telemetry import process_scoring_background

logger = logging.getLogger(__name__)

async def run_end_of_day_aggregation():
    """
    Grabs raw telemetry logs, runs baseline calculations, and locks records in daily_metrics collection.
    """
    logger.info("Executing End-of-Day maintenance script aggregation...")
    db = get_db()
    if db is None:
        logger.error("Database connection not available during end-of-day maintenance.")
        return
        
    try:
        # Get all user IDs
        cursor = db.users.find({}, {"_id": 1})
        users = await cursor.to_list(length=10000)
        
        current_date_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        
        for user in users:
            user_id = str(user["_id"])
            logger.info(f"Locking metrics record for user {user_id} on date {current_date_str}")
            # process_scoring_background aggregates raw logs, runs baseline calculation, and updates daily_metrics
            await process_scoring_background(user_id, current_date_str)
            
        logger.info("End-of-Day metrics lockdown completed successfully. Local variables reset for next tracking period.")
    except Exception as e:
        logger.error(f"Error executing end-of-day aggregation: {e}", exc_info=True)

async def start_end_of_day_scheduler():
    """
    Automated background loop that fires daily at 23:59:00 system time.
    """
    logger.info("Starting automated End-of-Day Maintenance Scheduler.")
    while True:
        try:
            now = datetime.now()
            # Calculate duration until next 23:59:00 system time
            target_time = now.replace(hour=23, minute=59, second=0, microsecond=0)
            if now >= target_time:
                # If already past 23:59 today, target 23:59 tomorrow
                target_time += timedelta(days=1)
                
            sleep_duration = (target_time - now).total_seconds()
            logger.info(f"Scheduler sleeping for {sleep_duration:.2f} seconds until next trigger at 23:59:00")
            
            # Wait until target time
            await asyncio.sleep(sleep_duration)
            
            # Execute maintenance task
            await run_end_of_day_aggregation()
            
            # Prevent double-triggering in the same minute window
            await asyncio.sleep(10)
        except asyncio.CancelledError:
            logger.info("End-of-Day Scheduler loop cancelled.")
            break
        except Exception as e:
            logger.error(f"Error in End-of-Day Scheduler: {e}", exc_info=True)
            await asyncio.sleep(60)
