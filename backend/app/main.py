import asyncio
import logging
from contextlib import asynccontextmanager, suppress

from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import (
    admin,
    analysis,
    auth,
    dashboard,
    health,
    metrics,
    lifecycle,
    feedback,
    narratives,
    notifications,
    questions,
    reviews,
    vaccine_content,
)
from app.core.config import settings
from app.services.guest_alerts import process_alerts
from app.services.notifications import process_content_jobs
from app.services.telemetry import configure, trace_request
from app.database.database import engine
from app.schemas.common import RootResponse
from app.services.analysis import AnalysisUnavailableError, analysis_service
from app.services.narratives import NarrativePersistenceError
from app.services.questions import QuestionPersistenceError
from app.services.rate_limit import RateLimitExceeded, RateLimitUnavailable
from app.services.reviews import ReviewPersistenceError
from app.services.vaccine_content import VaccineContentPersistenceError
from app.services.vaxinfo_qa import warmup_vaxinfo

logger = logging.getLogger(__name__)
# Access logs contain raw paths and query strings, including guest credentials.
logging.getLogger("uvicorn.access").disabled = True
logging.getLogger("httpx").setLevel(logging.WARNING)
logging.getLogger("httpcore").setLevel(logging.WARNING)

OPENAPI_TAGS = [
    {
        "name": "Guest alert settings",
        "description": "Guest alert subscriptions and verification.",
    },
    {
        "name": "Private guest follow-up",
        "description": "Private messages between guests and assigned experts.",
    },
    {
        "name": "Private fact-checks",
        "description": "Assignment, drafting and review of private fact-checks.",
    },
    {
        "name": "Article reports",
        "description": "Article reporting and moderation.",
    },
    {
        "name": "FAQs",
        "description": "Public answers and editorial approval workflows.",
    },
    {
        "name": "Private human questions",
        "description": "Private expert questions and guest tracking.",
    },

    {
        "name": "Health",
        "description": "Application and database availability checks.",
    },
    {
        "name": "Authentication",
        "description": "Registration, login, token issuance, and token verification.",
    },
    {
        "name": "Accounts",
        "description": "Authenticated account, password, and email-management actions.",
    },
    {
        "name": "Invitation Management",
        "description": "Invitation creation, acceptance, listing, and revocation.",
    },
    {
        "name": "User Management",
        "description": "Administrator-only user directory and account-management actions.",
    },
    {
        "name": "Administrator Dashboard",
        "description": "Administrator-only operational summary statistics.",
    },
    {
        "name": "Dashboard",
        "description": "Authenticated-user activity and owned-record summaries.",
    },
    {
        "name": "Audit Logs",
        "description": "Administrator-only audit event search and pagination.",
    },
    {
        "name": "Permission Management",
        "description": (
            "Administrator-only permission catalogue and role assignment inspection."
        ),
    },
    {
        "name": "Narratives",
        "description": (
            "CHW/community narrative intake, Health Expert-approved communications, "
            "and immutable history."
        ),
    },
    {
        "name": "Narrative Reviews",
        "description": (
            "Human Health Expert assignments, structured review records, evidence, and "
            "explicit escalation status."
        ),
    },
    {
        "name": "Vaccine Content",
        "description": (
            "Published official vaccine content and administrator-managed registry "
            "records."
        ),
    },
    {
        "name": "Questions",
        "description": (
            "Legacy owner-scoped community questions retained for compatibility; "
            "the primary product flow is narrative review and publication."
        ),
    },
    {
        "name": "Question Reviews",
        "description": (
            "Legacy Health Expert question responses retained for compatibility."
        ),
    },
    {
        "name": "Notifications",
        "description": (
            "Authenticated Expo push-device registration and published-content cadence "
            "preferences."
        ),
    },
    {
        "name": "Analysis",
        "description": (
            "Authenticated dataset summaries, model predictions, and model-linked "
            "SHAP explanations."
        ),
    },
]


def documentation_url(app_env: str) -> str | None:
    """Keep the generated OpenAPI document out of production deployments."""

    return None if app_env == "production" else "/openapi.json"


@asynccontextmanager
async def app_lifespan(_app: FastAPI):
    """Load analytical artifacts without making API startup depend on them."""

    analysis_service.load()
    warmup_vaxinfo()
    workers = []
    if settings.GUEST_EMAIL_ALERTS_ENABLED:
        workers.append(asyncio.create_task(process_alerts()))
    if settings.EXPO_PUSH_ENABLED and settings.EXPO_PUSH_URL:
        workers.append(asyncio.create_task(process_content_jobs()))
    try:
        yield
    finally:
        for worker in workers:
            worker.cancel()
            with suppress(asyncio.CancelledError):
                await worker


app = FastAPI(
    title="VaxInfo API",
    description=(
        "Backend API for the VaxInfo mobile application. Protected endpoints "
        "use JWT bearer access tokens obtained from the authentication endpoints."
    ),
    version="1.0.0",
    openapi_tags=OPENAPI_TAGS,
    openapi_url=documentation_url(settings.APP_ENV),
    docs_url=None if settings.APP_ENV == "production" else "/docs",
    redoc_url=None if settings.APP_ENV == "production" else "/redoc",
    lifespan=app_lifespan,
)

configured_origins = [
    origin.strip()
    for origin in settings.CORS_ALLOWED_ORIGINS.split(",")
    if origin.strip()
]
allowed_origins = configured_origins or (
    ["http://localhost:3000", "http://127.0.0.1:3000"]
    if settings.APP_ENV != "production"
    else []
)
app.add_middleware(GZipMiddleware, minimum_size=1024, compresslevel=5)
if allowed_origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=allowed_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Guest-Alert-Token"],
    )


tracer = configure(engine, settings.OTEL_EXPORTER_OTLP_TRACES_ENDPOINT)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    try:
        response = await trace_request(request, call_next, tracer)
    except Exception:
        # Do not let ASGI emit an exception chain containing user input.
        logger.error("Request processing failed")
        response = JSONResponse(status_code=500, content={"detail": "Request failed"})
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    if request.url.path.startswith(
        (
            "/api/v1/guest",
            "/api/v1/feedback",
            "/api/v1/lifecycle",
            "/api/v1/auth",
            "/api/v1/admin",
            "/api/v1/dashboard",
            "/api/v1/narratives",
            "/api/v1/reviews",
            "/api/v1/vaccine-content",
            "/api/v1/admin/vaccine-content",
            "/api/v1/questions",
            "/api/v1/review/questions",
            "/api/v1/notifications",
            "/api/v1/analysis",
        )
    ):
        response.headers.setdefault("Cache-Control", "no-store")
    if settings.APP_ENV == "production":
        response.headers.setdefault(
            "Strict-Transport-Security",
            "max-age=31536000; includeSubDomains",
        )
    return response


@app.exception_handler(RateLimitExceeded)
async def rate_limit_exceeded_handler(
    request: Request,
    error: RateLimitExceeded,
):
    return JSONResponse(
        status_code=429,
        content={"detail": "Too many requests"},
        headers={"Retry-After": str(error.retry_after)},
    )


@app.exception_handler(RequestValidationError)
async def request_validation_error_handler(
    request: Request,
    error: RequestValidationError,
):
    """Return validation details without echoing submitted request values."""

    sanitized_errors = [
        {key: value for key, value in detail.items() if key != "input"}
        for detail in error.errors()
    ]
    return JSONResponse(
        status_code=422,
        content={"detail": jsonable_encoder(sanitized_errors)},
    )


@app.exception_handler(RateLimitUnavailable)
async def rate_limit_unavailable_handler(
    request: Request,
    error: RateLimitUnavailable,
):
    return JSONResponse(
        status_code=503,
        content={"detail": "Request protection is temporarily unavailable"},
    )


def _log_persistence_error(message: str, error: Exception) -> None:
    """Record server-side diagnostics without exposing details in API responses."""

    logger.error(message)  # Never serialize driver exceptions or their causes.


@app.exception_handler(NarrativePersistenceError)
async def narrative_persistence_error_handler(
    request: Request,
    error: NarrativePersistenceError,
):
    _log_persistence_error("Narrative persistence failure", error)
    return JSONResponse(
        status_code=503,
        content={"detail": "Narrative storage is temporarily unavailable"},
    )


@app.exception_handler(ReviewPersistenceError)
async def review_persistence_error_handler(
    request: Request,
    error: ReviewPersistenceError,
):
    _log_persistence_error("Review persistence failure", error)
    return JSONResponse(
        status_code=503,
        content={"detail": "Review storage is temporarily unavailable"},
    )


@app.exception_handler(VaccineContentPersistenceError)
async def vaccine_content_persistence_error_handler(
    request: Request,
    error: VaccineContentPersistenceError,
):
    _log_persistence_error("Vaccine content persistence failure", error)
    return JSONResponse(
        status_code=503,
        content={"detail": "Vaccine content storage is temporarily unavailable"},
    )


@app.exception_handler(QuestionPersistenceError)
async def question_persistence_error_handler(
    request: Request,
    error: QuestionPersistenceError,
):
    _log_persistence_error("Question persistence failure", error)
    return JSONResponse(
        status_code=503,
        content={"detail": "Question storage is temporarily unavailable"},
    )


@app.exception_handler(AnalysisUnavailableError)
async def analysis_unavailable_handler(
    request: Request,
    error: AnalysisUnavailableError,
):
    return JSONResponse(
        status_code=503,
        content={"detail": "Analysis service is temporarily unavailable"},
    )


app.include_router(metrics.router, prefix="/api/v1")
app.include_router(lifecycle.router, prefix="/api/v1")
app.include_router(feedback.router, prefix="/api/v1")
app.include_router(
    health.router,
    prefix="/api/v1",
)

# Alias for common health checks (e.g. /health) without changing the /api/v1 paths.
app.include_router(
    health.router,
    include_in_schema=False,
)

app.include_router(
    auth.router,
    prefix="/api/v1/auth",
)

app.include_router(
    admin.router,
    prefix="/api/v1/admin",
)

app.include_router(
    dashboard.router,
    prefix="/api/v1",
)

app.include_router(
    narratives.router,
    prefix="/api/v1",
)

app.include_router(
    reviews.router,
    prefix="/api/v1",
)

app.include_router(
    vaccine_content.router,
    prefix="/api/v1",
)

app.include_router(
    questions.router,
    prefix="/api/v1",
)

app.include_router(
    notifications.router,
    prefix="/api/v1",
)

app.include_router(
    analysis.router,
    prefix="/api/v1",
)


@app.get(
    "/",
    response_model=RootResponse,
    response_description="API welcome information.",
    summary="Show API welcome information",
    description=(
        "Return the API welcome message and the interactive documentation path "
        "when documentation is enabled for the current environment."
    ),
    tags=["Health"],
)
async def root():
    return {
        "message": "Welcome to VaxInfo API",
        "documentation": "/docs" if settings.APP_ENV != "production" else None,
    }
