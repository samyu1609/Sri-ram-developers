import time
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from backend.app.core.config import settings
from backend.app.core.logging import logger
from backend.app.core.exceptions import register_exception_handlers
from backend.app.core.database import check_database_connection
from backend.app.api.v1.api import api_router
from backend.app.schemas.health import HealthResponse
from backend.app.services.health_service import HealthService


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    logger.info(f"Starting {settings.PROJECT_NAME} in {settings.ENVIRONMENT} mode...")
    db_check = check_database_connection()
    if db_check.get("connected"):
        logger.info(f"PostgreSQL connection established successfully: {db_check.get('database')}")
    else:
        logger.warning(f"PostgreSQL initial connection warning: {db_check.get('error')}")
    yield
    # Shutdown
    logger.info(f"Shutting down {settings.PROJECT_NAME}...")


app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Enterprise backend API for Sri Ram City Home Developers real estate platform.",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url=f"{settings.API_V1_PREFIX}/openapi.json",
    lifespan=lifespan,
)

# Exception handlers
register_exception_handlers(app)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Request timing & logging middleware
@app.middleware("http")
async def add_process_time_and_log(request: Request, call_next):
    start_time = time.time()
    response = await call_next(request)
    process_time = time.time() - start_time
    response.headers["X-Process-Time"] = f"{process_time:.4f}s"
    if request.url.path not in ["/health", "/api/v1/health"]:
        logger.info(f"{request.method} {request.url.path} - {response.status_code} ({process_time:.3f}s)")
    return response


# Root-level health check for load balancers / cloud orchestration
@app.get("/health", response_model=HealthResponse, tags=["Health"], summary="Root Health Check")
def root_health():
    return HealthService.get_health_status()


# Versioned API routes
app.include_router(api_router, prefix=settings.API_V1_PREFIX)

