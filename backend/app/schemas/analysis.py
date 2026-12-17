from __future__ import annotations

import unicodedata
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator

MAX_ANALYSIS_TEXT_LENGTH = 5000


def _analysis_text(value: str, *, max_length: int = MAX_ANALYSIS_TEXT_LENGTH) -> str:
    normalized = value.strip()
    if not normalized:
        raise ValueError("text must contain non-whitespace characters")
    if any(
        unicodedata.category(character) == "Cc" and character not in "\t\n\r"
        for character in normalized
    ):
        raise ValueError("text contains unsupported control characters")
    if len(normalized) > max_length:
        raise ValueError(f"text must be at most {max_length} characters")
    return normalized


class AnalysisRequest(BaseModel):
    """Text submitted for the approved Phase 3 model."""

    text: str = Field(min_length=1, max_length=MAX_ANALYSIS_TEXT_LENGTH)
    top_k: int = Field(default=10, ge=1, le=20)

    model_config = ConfigDict(extra="forbid")

    @field_validator("text")
    @classmethod
    def normalize_text(cls, value: str) -> str:
        return _analysis_text(value)


class AnalysisLabelResponse(BaseModel):
    label: str
    predicted: bool
    model_score_probability: float = Field(ge=0, le=1)
    decision_score_log_odds: float
    score_is_not_calibrated_confidence: bool = True


class AnalysisPredictionResponse(BaseModel):
    model_version: str
    task: str
    predictions: list[AnalysisLabelResponse]
    none_predicted: bool
    limitations: list[str]
    responsible_use: str


class AnalysisContributionResponse(BaseModel):
    rank: int = Field(ge=1)
    feature: str
    tfidf_value: float
    shap_value: float
    direction: str
    model_score_probability: float = Field(ge=0, le=1)
    score_is_not_calibrated_confidence: bool = True


class AnalysisLocalLabelResponse(BaseModel):
    label: str
    predicted: bool
    model_score_probability: float = Field(ge=0, le=1)
    decision_score_log_odds: float
    base_value_log_odds: float
    shap_sum_log_odds: float
    additivity_error: float = Field(ge=0)
    contributions: list[AnalysisContributionResponse]


class AnalysisLocalExplanationResponse(BaseModel):
    model_version: str
    explanation_method: str
    predictions: list[AnalysisLabelResponse]
    explanations: list[AnalysisLocalLabelResponse]
    limitations: list[str]
    responsible_use: str


class AnalysisGlobalFeatureResponse(BaseModel):
    label: str
    rank: int = Field(ge=1)
    feature: str
    mean_abs_shap: float = Field(ge=0)
    mean_shap: float
    nonzero_fraction: float = Field(ge=0, le=1)


class AnalysisGlobalLabelResponse(BaseModel):
    label: str
    top_features: list[AnalysisGlobalFeatureResponse]


class AnalysisGlobalExplanationResponse(BaseModel):
    model_version: str
    explanation_method: str
    feature_count: int = Field(ge=1)
    rows_explained: int = Field(ge=1)
    background_rows: int = Field(ge=1)
    labels: list[AnalysisGlobalLabelResponse]
    limitations: list[str]
    responsible_use: str


class AnalysisDatasetLabelResponse(BaseModel):
    label: str
    row_count: int = Field(ge=0)


class AnalysisDatasetSummaryResponse(BaseModel):
    dataset_version: str
    source_sha256: str
    record_count: int = Field(ge=0)
    split_counts: dict[str, int]
    labels: list[AnalysisDatasetLabelResponse]
    limitations: list[str]


class AnalysisModelInfoResponse(BaseModel):
    model_version: str
    task: str
    selected_model: str
    validation_metrics: dict[str, Any]
    test_metrics: dict[str, Any]
    explanation_method: str
    limitations: list[str]
    responsible_use: str
