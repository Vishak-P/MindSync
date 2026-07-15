import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from datetime import datetime
from contextlib import asynccontextmanager

from backend.app.services.db import connect_to_mongo, close_mongo_connection
from backend.app.api import auth, telemetry, dashboard, coach, habits, distraction

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Establish connection with MongoDB Atlas upon server spin up
    await connect_to_mongo()
    
    # Start the automated end-of-day maintenance scheduler
    from backend.app.services.maintenance import start_end_of_day_scheduler
    import asyncio
    scheduler_task = asyncio.create_task(start_end_of_day_scheduler())
    
    yield
    
    # Cancel the scheduler task on shutdown
    scheduler_task.cancel()
    try:
        await scheduler_task
    except asyncio.CancelledError:
        pass
        
    # Safely release connections upon server shutdown
    await close_mongo_connection()

app = FastAPI(
    title="MindSync AI API Gateway",
    description="Cognitive wellness scoring and mobile telemetry aggregation gateway.",
    version="1.0.0",
    lifespan=lifespan
)

# Bind CORS origins to allow any connection.
# Crucial for React Native physical device testing on local IPv4 address.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount endpoints under v1 sub-routing
app.include_router(auth.router, prefix="/api/v1")
app.include_router(telemetry.router, prefix="/api/v1")
app.include_router(dashboard.router, prefix="/api/v1")
app.include_router(coach.router, prefix="/api/v1")
app.include_router(habits.router, prefix="/api/v1")
app.include_router(distraction.router, prefix="/api/v1")

@app.get("/")
async def gateway_health():
    return {
        "status": "healthy",
        "service": "MindSync AI Backend",
        "time": datetime.utcnow().isoformat()
    }

if __name__ == "__main__":
    # Serve explicitly binding on host 0.0.0.0 and port 8000 to enable Wi-Fi incoming device traffic
    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=True)
