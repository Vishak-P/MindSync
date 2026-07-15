import os
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    MONGODB_URL: str = "mongodb://localhost:27017"
    DB_NAME: str = "mindsync"
    JWT_SECRET_KEY: str = "mindsync_super_secret_jwt_key_development_only"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440
    ANTHROPIC_API_KEY: str = ""
    FIREBASE_CREDENTIALS_JSON: str = ""
    GOOGLE_CLIENT_ID: str = ""
    GEMINI_API_KEY: str = ""
    
    model_config = SettingsConfigDict(
        env_file=["backend/.env", ".env"],
        env_file_encoding="utf-8",
        extra="ignore"
    )

settings = Settings()
