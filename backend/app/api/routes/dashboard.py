from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.dependencies import require_permissions
from app.api.docs import documented_responses
from app.core.permissions import Permission
from app.database.dependencies import get_db
from app.models.user import User
from app.schemas.dashboard import OwnerQuestionCounts, PersonalDashboardSummaryResponse
from app.services.dashboard import get_owner_question_counts, get_personal_dashboard_summary

router = APIRouter()
personal_dashboard_dependency = require_permissions(Permission.NARRATIVE_READ_OWN)


question_counts_dependency = require_permissions(Permission.QUESTION_READ_OWN)


@router.get("/dashboard/question-counts", response_model=OwnerQuestionCounts, tags=["Dashboard"])
def personal_question_counts(current_user: User = Depends(question_counts_dependency), db: Session = Depends(get_db)):
    """Get question counts for the signed-in user."""
    return get_owner_question_counts(db, current_user.id)


@router.get(
    "/dashboard/summary",
    response_model=PersonalDashboardSummaryResponse,
    response_model_exclude_unset=True,
    status_code=status.HTTP_200_OK,
    response_description="Personal activity and owned narrative status summary.",
    summary="Get the personal dashboard summary",
    description=(
        "Return metrics and recent narratives owned by the authenticated account. "
        "Review data is limited to status and never includes Health Expert notes, "
        "outcomes, evidence, or other users' records."
    ),
    responses=documented_responses(
        status.HTTP_401_UNAUTHORIZED,
        status.HTTP_403_FORBIDDEN,
    ),
    tags=["Dashboard"],
)
def get_personal_dashboard(
    current_user: User = Depends(personal_dashboard_dependency),
    db: Session = Depends(get_db),
):
    return get_personal_dashboard_summary(db, owner_id=current_user.id)
