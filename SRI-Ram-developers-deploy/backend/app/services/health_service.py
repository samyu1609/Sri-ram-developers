from datetime import datetime, timezone
from backend.app.core.config import settings
from backend.app.core.database import check_database_connection
from backend.app.schemas.health import HealthResponse, DatabaseHealth


class HealthService:
    @staticmethod
    def get_health_status() -> HealthResponse:
        db_status = check_database_connection()
        return HealthResponse(
            status="ok" if db_status.get("connected") else "degraded",
            project_name=settings.PROJECT_NAME,
            environment=settings.ENVIRONMENT,
            version="1.0.0",
            current_time=datetime.now(timezone.utc),
            database=DatabaseHealth(
                connected=db_status.get("connected", False),
                database=db_status.get("database", settings.POSTGRES_DB),
                version=db_status.get("version"),
                timestamp=db_status.get("timestamp"),
                error=db_status.get("error"),
            ),
        )

