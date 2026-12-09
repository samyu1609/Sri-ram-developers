from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class DatabaseHealth(BaseModel):
    connected: bool
    database: str
    version: Optional[str] = None
    timestamp: Optional[str] = None
    error: Optional[str] = None


class HealthResponse(BaseModel):
    status: str = Field("ok", description="Overall system health status")
    project_name: str
    environment: str
    version: str = "1.0.0"
    current_time: datetime
    database: DatabaseHealth

