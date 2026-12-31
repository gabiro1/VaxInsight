from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.api.dependencies import require_permissions
from app.api.docs import documented_responses
from app.core.config import settings
from app.core.permissions import Permission
from app.database.dependencies import get_db
from app.models.user import User
from app.models.vaccine_content import ContentLanguage
from app.schemas.vaccine_content import (
    VaccineContentCreate,
    VaccineContentResponse,
    VaccineContentUpdate,
    VaxInfoKnowledgeResponse,
)
from app.services.vaccine_content import (
    VaccineContentConflict,
    create_vaccine_content,
    delete_vaccine_content,
    get_published_content,
    import_local_article_drafts,
    list_managed_content,
    list_published_content,
    update_vaccine_content,
)
from app.services.vaccine_articles import articles
from app.services.public_cache import cached_knowledge

from app.api.routes import article_reports, faqs

router = APIRouter()
router.include_router(article_reports.router)
router.include_router(faqs.router)
content_manage_dependency = require_permissions(Permission.VACCINE_CONTENT_MANAGE)


if settings.APP_ENV == "development":
    @router.post("/development/article-preview", include_in_schema=False)
    def preview_local_articles(response: Response, x_preview_code: str = Header(default="")):
        from app.services.article_preview import preview_bundle

        response.headers["Cache-Control"] = "private, no-store"
        return preview_bundle(x_preview_code)


@router.get(
    "/vaxinfo/knowledge",
    response_model=list[VaxInfoKnowledgeResponse],
    status_code=status.HTTP_200_OK,
    summary="List authoritative VaxInfo knowledge",
    description=(
        "Return the source-backed medical knowledge package used by the VaxInfo "
        "question-answering and public information screens."
    ),
    tags=["Vaccine Content"],
)
def list_authoritative_vaxinfo_knowledge(
    topic: str | None = Query(default=None, min_length=1, max_length=100),
    vaccine: str | None = Query(default=None, min_length=1, max_length=100),
):
    return cached_knowledge(topic=topic, vaccine=vaccine)


@router.get(
    "/vaccine-content",
    response_model=list[VaccineContentResponse],
    status_code=status.HTTP_200_OK,
    response_description="Published official vaccine content.",
    summary="List published vaccine content",
    description=(
        "Return only administrator-approved published content. Results may be "
        "filtered by the supported language and content category."
    ),
    responses=documented_responses(
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        status.HTTP_503_SERVICE_UNAVAILABLE,
    ),
    tags=["Vaccine Content"],
)
def list_vaccine_content(
    language: ContentLanguage | None = Query(
        default=None,
        description="Filter by supported content language: rw, fr or en.",
    ),
    category: str | None = Query(
        default=None,
        min_length=1,
        max_length=100,
        description="Filter by the exact content category.",
    ),
    db: Session = Depends(get_db),
):
    return list_published_content(db, language=language, category=category)


@router.get(
    "/vaccine-content/{content_id}",
    response_model=VaccineContentResponse,
    status_code=status.HTTP_200_OK,
    response_description="One published official vaccine content record.",
    summary="Get published vaccine content",
    description="Return one administrator-approved published registry record.",
    responses=documented_responses(
        status.HTTP_404_NOT_FOUND,
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        status.HTTP_503_SERVICE_UNAVAILABLE,
    ),
    tags=["Vaccine Content"],
)
def get_vaccine_content(
    content_id: UUID,
    db: Session = Depends(get_db),
):
    content = get_published_content(db, content_id=content_id)
    if content is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Vaccine content not found",
        )
    return content


@router.post(
    "/admin/vaccine-content/import-articles",
    response_model=list[VaccineContentResponse],
    status_code=status.HTTP_200_OK,
    summary="Import local article drafts",
    description=(
        "Import the on-disk English vaccine article drafts into the managed content "
        "registry as draft records. Existing category/language/version editions are skipped."
    ),
    responses=documented_responses(
        status.HTTP_401_UNAUTHORIZED,
        status.HTTP_403_FORBIDDEN,
        status.HTTP_503_SERVICE_UNAVAILABLE,
    ),
    tags=["Vaccine Content"],
)
def import_article_drafts(
    current_user: User = Depends(content_manage_dependency),
    db: Session = Depends(get_db),
):
    return import_local_article_drafts(db, actor=current_user)


@router.get(
    "/admin/vaccine-content",
    response_model=list[VaccineContentResponse],
    status_code=status.HTTP_200_OK,
    summary="List managed vaccine content",
    description="Return drafts and published vaccine content for authorized managers.",
    responses=documented_responses(
        status.HTTP_401_UNAUTHORIZED,
        status.HTTP_403_FORBIDDEN,
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        status.HTTP_503_SERVICE_UNAVAILABLE,
    ),
    tags=["Vaccine Content"],
)
def list_admin_content(
    language: ContentLanguage | None = Query(default=None),
    current_user: User = Depends(content_manage_dependency),
    db: Session = Depends(get_db),
):
    del current_user
    return list_managed_content(db, language=language)


@router.post(
    "/admin/vaccine-content",
    response_model=VaccineContentResponse,
    status_code=status.HTTP_201_CREATED,
    response_description="The created draft or published vaccine content record.",
    summary="Create vaccine content",
    description=(
        "Create administrator-managed content and reuse an identical source. Draft "
        "records remain hidden from the published read endpoints; publishing records "
        "the authenticated administrator and approval timestamp."
    ),
    responses=documented_responses(
        status.HTTP_401_UNAUTHORIZED,
        status.HTTP_403_FORBIDDEN,
        status.HTTP_409_CONFLICT,
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        status.HTTP_503_SERVICE_UNAVAILABLE,
    ),
    tags=["Vaccine Content"],
)
def create_content(
    content_data: VaccineContentCreate,
    current_user: User = Depends(content_manage_dependency),
    db: Session = Depends(get_db),
):
    source = content_data.source
    # VaccineContentCreate guarantees a normalized source in its model validator.
    try:
        content = create_vaccine_content(
            db,
            actor=current_user,
            source_authority=source.authority,
            source_name=source.name,
            source_url=str(source.url),
            source_jurisdiction=source.jurisdiction,
            language=content_data.language,
            category=content_data.category,
            title=content_data.title,
            summary=content_data.summary,
            body=content_data.body,
            version=content_data.version,
            status=content_data.status,
        )
    except VaccineContentConflict:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This vaccine content version already exists",
        ) from None

    return content


@router.put(
    "/admin/vaccine-content/{content_id}",
    response_model=VaccineContentResponse,
    status_code=status.HTTP_200_OK,
    summary="Update vaccine content",
    description="Replace one administrator-managed draft or published content record.",
    responses=documented_responses(
        status.HTTP_401_UNAUTHORIZED,
        status.HTTP_403_FORBIDDEN,
        status.HTTP_404_NOT_FOUND,
        status.HTTP_409_CONFLICT,
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        status.HTTP_503_SERVICE_UNAVAILABLE,
    ),
    tags=["Vaccine Content"],
)
def update_content(
    content_id: UUID,
    content_data: VaccineContentUpdate,
    current_user: User = Depends(content_manage_dependency),
    db: Session = Depends(get_db),
):
    source = content_data.source
    try:
        content = update_vaccine_content(
            db,
            actor=current_user,
            content_id=content_id,
            source_authority=source.authority,
            source_name=source.name,
            source_url=str(source.url),
            source_jurisdiction=source.jurisdiction,
            language=content_data.language,
            category=content_data.category,
            title=content_data.title,
            summary=content_data.summary,
            body=content_data.body,
            version=content_data.version,
            status=content_data.status,
        )
    except VaccineContentConflict:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This vaccine content version already exists",
        ) from None
    if content is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Vaccine content not found",
        )
    return content


@router.delete(
    "/admin/vaccine-content/{content_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete vaccine content",
    description="Permanently remove one administrator-managed content record.",
    responses=documented_responses(
        status.HTTP_401_UNAUTHORIZED,
        status.HTTP_403_FORBIDDEN,
        status.HTTP_404_NOT_FOUND,
        status.HTTP_503_SERVICE_UNAVAILABLE,
    ),
    tags=["Vaccine Content"],
)
def delete_content(
    content_id: UUID,
    current_user: User = Depends(content_manage_dependency),
    db: Session = Depends(get_db),
):
    if not delete_vaccine_content(db, actor=current_user, content_id=content_id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Vaccine content not found",
        )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get(
    "/vaxinfo/articles", tags=["Vaccine Content"],
    description="List the latest medically reviewed and published edition for each vaccine in the requested language.",
)
def list_articles(language: ContentLanguage = ContentLanguage.EN, db: Session = Depends(get_db)):
    return articles(db, language.value)


@router.get(
    "/vaxinfo/articles/{slug}", tags=["Vaccine Content"],
    description="Read a published vaccine article with ordered sections, source links and diagrams in the requested language.",
    responses={404: {"description": "No approved edition available in this language."}},
)
def get_article(slug: str, language: ContentLanguage = ContentLanguage.EN, db: Session = Depends(get_db)):
    matches = articles(db, language.value, slug)
    if not matches:
        raise HTTPException(status_code=404, detail="Article unavailable")
    return matches[0]
