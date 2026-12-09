from fastapi import APIRouter
from backend.app.schemas.health import HealthResponse
from backend.app.services.health_service import HealthService

router = APIRouter()


@router.get("", response_model=HealthResponse, summary="System & Database Health Check")
def get_health() -> HealthResponse:
    """Returns application status, database connectivity metrics and timestamp."""
    return HealthService.get_health_status()

