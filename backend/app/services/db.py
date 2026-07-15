from motor.motor_asyncio import AsyncIOMotorClient
from backend.app.core.config import settings
import logging

logger = logging.getLogger(__name__)

class Database:
    client: AsyncIOMotorClient = None
    db = None

db_instance = Database()

async def connect_to_mongo():
    logger.info(f"Connecting to MongoDB at: {settings.MONGODB_URL.split('@')[-1]}")
    db_instance.client = AsyncIOMotorClient(settings.MONGODB_URL)
    db_instance.db = db_instance.client[settings.DB_NAME]
    
    async def safe_create_index(collection, keys, **kwargs):
        try:
            await collection.create_index(keys, **kwargs)
        except Exception as e:
            logger.warning(f"Database index creation warning on collection {collection.name}: {e}")

    # Setup compounding indexing on telemetry logs
    await safe_create_index(db_instance.db.telemetry_raw, [("user_id", 1), ("timestamp", -1)])
    
    # Unique email indexes for user profiles
    await safe_create_index(db_instance.db.users, "email", unique=True)
    
    # Unique query metrics constraints
    await safe_create_index(db_instance.db.daily_metrics, [("user_id", 1), ("date", 1)], unique=True)

    # Compound index for user app usage
    await safe_create_index(db_instance.db.user_app_usage, [("user_id", 1), ("date", 1)], unique=True)

    # Compound index for app suggestions
    await safe_create_index(db_instance.db.app_usage_suggestions, [("user_id", 1), ("date", 1)], unique=True)

    # Compound index for habits search
    await safe_create_index(db_instance.db.habits, [("user_id", 1), ("type", 1)])

    # Compound index for chat history sessions
    await safe_create_index(db_instance.db.chat_history, [("user_id", 1), ("session_id", 1)])
    
    logger.info("MongoDB collections and indexes initialized successfully.")

async def close_mongo_connection():
    if db_instance.client:
        db_instance.client.close()
        logger.info("MongoDB connection closed.")

def get_db():
    return db_instance.db
