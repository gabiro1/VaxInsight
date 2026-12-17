import logging

from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy.orm import Session

from app.api.dependencies import require_permissions
from app.api.docs import documented_responses
from app.core.config import settings
from app.core.permissions import Permission
from app.database.dependencies import get_db
from app.models.user import User
from app.schemas.analysis import (
    AnalysisDatasetSummaryResponse,
    AnalysisGlobalExplanationResponse,
    AnalysisLocalExplanationResponse,
    AnalysisModelInfoResponse,
    AnalysisPredictionResponse,
    AnalysisRequest,
)
from app.services.analysis import (
    AnalysisService,
    AnalysisUnavailableError,
    get_analysis_service,
)
from app.services.notifications import (
    NotificationPersistenceError,
    record_analysis_completion,
)
from app.services.rate_limit import enforce_rate_limit

router = APIRouter()
logger = logging.getLogger(__name__)
analysis_read_dependency = require_permissions(Permission.ANALYSIS_READ)
analysis_request_dependency = require_permissions(Permission.ANALYSIS_REQUEST)


@router.get(
    "/analysis/dataset-summary",
    response_model=AnalysisDatasetSummaryResponse,
    status_code=status.HTTP_200_OK,
    response_description="The authorized dataset-level analytical summary.",
    summary="Get the analytical dataset summary",
    description=(
        "Return aggregate dataset metadata from the approved Phase 2 artifact. "
        "The response excludes raw records, source IDs, and source file paths."
    ),
    responses=documented_responses(
        status.HTTP_401_UNAUTHORIZED,
        status.HTTP_403_FORBIDDEN,
        status.HTTP_503_SERVICE_UNAVAILABLE,
    ),
    tags=["Analysis"],
)
def get_dataset_summary(
    current_user: User = Depends(analysis_read_dependency),
    analysis_service: AnalysisService = Depends(get_analysis_service),
):
    return analysis_service.dataset_summary()


@router.get(
    "/analysis/model",
    response_model=AnalysisModelInfoResponse,
    status_code=status.HTTP_200_OK,
    response_description="The approved model version, evaluation metadata, and limits.",
    summary="Get model information",
    description=(
        "Return model identity, held-out evaluation metadata, explanation method, and "
        "responsible-use limitations without exposing model file paths."
    ),
    responses=documented_responses(
        status.HTTP_401_UNAUTHORIZED,
        status.HTTP_403_FORBIDDEN,
        status.HTTP_503_SERVICE_UNAVAILABLE,
    ),
    tags=["Analysis"],
)
def get_model_info(
    current_user: User = Depends(analysis_read_dependency),
    analysis_service: AnalysisService = Depends(get_analysis_service),
):
    return analysis_service.model_info()


@router.get(
    "/analysis/explanations/global",
    response_model=AnalysisGlobalExplanationResponse,
    status_code=status.HTTP_200_OK,
    response_description="Global SHAP feature-contribution summaries.",
    summary="Get global model explanations",
    description=(
        "Return model-linked global SHAP summaries for the approved explanation sample. "
        "Feature contributions describe associations in model score space, not causation."
    ),
    responses=documented_responses(
        status.HTTP_401_UNAUTHORIZED,
        status.HTTP_403_FORBIDDEN,
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        status.HTTP_503_SERVICE_UNAVAILABLE,
    ),
    tags=["Analysis"],
)
def get_global_explanations(
    top_k: int = Query(default=10, ge=1, le=20),
    current_user: User = Depends(analysis_read_dependency),
    analysis_service: AnalysisService = Depends(get_analysis_service),
):
    return analysis_service.global_explanation(top_k)


@router.post(
    "/analysis/predict",
    response_model=AnalysisPredictionResponse,
    status_code=status.HTTP_200_OK,
    response_description="The model-associated labels for the submitted text.",
    summary="Analyze submitted text",
    description=(
        "Run the approved multi-label model on text submitted by an authorized user. "
        "The response is analytical decision support and is not medical advice or a "
        "verified misinformation judgment."
    ),
    responses=documented_responses(
        status.HTTP_401_UNAUTHORIZED,
        status.HTTP_403_FORBIDDEN,
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        status.HTTP_429_TOO_MANY_REQUESTS,
        status.HTTP_503_SERVICE_UNAVAILABLE,
    ),
    tags=["Analysis"],
)
def predict_text(
    request: Request,
    payload: AnalysisRequest,
    current_user: User = Depends(analysis_request_dependency),
    db: Session = Depends(get_db),
    analysis_service: AnalysisService = Depends(get_analysis_service),
):
    enforce_rate_limit(
        db,
        request,
        scope="analysis_request",
        limit=settings.ANALYSIS_RATE_LIMIT,
        identity=str(current_user.id),
    )
    prediction = analysis_service.prediction(payload.text)
    try:
        record_analysis_completion(db, user_id=current_user.id)
    except NotificationPersistenceError:
        # A reminder must never turn a successful analysis into a failed request.
        logger.warning("Could not arm the analysis reminder for user %s", current_user.id)
    return prediction


@router.post(
    "/analysis/explanations/local",
    response_model=AnalysisLocalExplanationResponse,
    status_code=status.HTTP_200_OK,
    response_description="The local SHAP contributions for the submitted text.",
    summary="Explain an analysis result",
    description=(
        "Generate local SHAP contributions for the submitted text. Contributions are "
        "reported in model log-odds space and must not be interpreted as causal or "
        "clinical explanations."
    ),
    responses=documented_responses(
        status.HTTP_401_UNAUTHORIZED,
        status.HTTP_403_FORBIDDEN,
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        status.HTTP_429_TOO_MANY_REQUESTS,
        status.HTTP_503_SERVICE_UNAVAILABLE,
    ),
    tags=["Analysis"],
)
def explain_local_text(
    request: Request,
    payload: AnalysisRequest,
    current_user: User = Depends(analysis_request_dependency),
    db: Session = Depends(get_db),
    analysis_service: AnalysisService = Depends(get_analysis_service),
):
    enforce_rate_limit(
        db,
        request,
        scope="analysis_request",
        limit=settings.ANALYSIS_RATE_LIMIT,
        identity=str(current_user.id),
    )
    try:
        return analysis_service.local_explanation(payload.text, payload.top_k)
    except AnalysisUnavailableError:
        raise
    except Exception:  # noqa: BLE001 - do not expose model/SHAP internals
        raise AnalysisUnavailableError from None
