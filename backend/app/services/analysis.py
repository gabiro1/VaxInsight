from __future__ import annotations

import hashlib
import json
from pathlib import Path
from threading import RLock
from typing import Any

import joblib
import numpy as np
import pandas as pd
import shap
from scipy import sparse
from sklearn.linear_model import LogisticRegression
from sklearn.multiclass import OneVsRestClassifier
from sklearn.pipeline import Pipeline

from app.core.config import PROJECT_ROOT, settings

MODEL_LABELS = (
    "conspiracy",
    "country",
    "ineffective",
    "ingredients",
    "mandatory",
    "pharma",
    "political",
    "religious",
    "rushed",
    "side-effect",
    "unnecessary",
)
LABEL_COLUMNS = tuple(f"label_{label.replace('-', '_')}" for label in MODEL_LABELS)
TASK = "multi-label text classification of vaccine annotation themes"
EXPLANATION_METHOD = "shap.LinearExplainer"
RESPONSIBLE_USE = (
    "This output describes associations learned by the model. It does not prove "
    "causation, medical truth, or misinformation, and it does not replace qualified "
    "human judgment."
)


class AnalysisUnavailableError(Exception):
    """Raised when the approved analytical artifact set cannot serve a request."""


def _resolve_path(value: str | Path) -> Path:
    path = Path(value).expanduser()
    return path if path.is_absolute() else PROJECT_ROOT / path


def _read_json(path: Path) -> dict[str, Any]:
    with path.open(encoding="utf-8") as file_handle:
        value = json.load(file_handle)
    if not isinstance(value, dict):
        raise TypeError(f"Expected an object in artifact: {path.name}")
    return value


def _text_hash(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


class AnalysisService:
    """Load and serve the approved local model/XAI artifact set."""

    def __init__(
        self,
        *,
        model_path: str | Path | None = None,
        dataset_path: str | Path | None = None,
        phase2_summary_path: str | Path | None = None,
        phase3_summary_path: str | Path | None = None,
        phase4_global_path: str | Path | None = None,
        phase4_summary_path: str | Path | None = None,
        background_rows: int | None = None,
    ):
        self._model_path = _resolve_path(
            model_path or settings.ANALYSIS_MODEL_PATH
        )
        self._dataset_path = _resolve_path(
            dataset_path or settings.ANALYSIS_PHASE2_DATASET_PATH
        )
        self._phase2_summary_path = _resolve_path(
            phase2_summary_path or settings.ANALYSIS_PHASE2_SUMMARY_PATH
        )
        self._phase3_summary_path = _resolve_path(
            phase3_summary_path or settings.ANALYSIS_PHASE3_SUMMARY_PATH
        )
        self._phase4_global_path = _resolve_path(
            phase4_global_path or settings.ANALYSIS_PHASE4_GLOBAL_PATH
        )
        self._phase4_summary_path = _resolve_path(
            phase4_summary_path or settings.ANALYSIS_PHASE4_SUMMARY_PATH
        )
        self._background_rows = background_rows or settings.ANALYSIS_BACKGROUND_ROWS
        self._load_attempted = False
        self._loaded = False
        self._load_error: str | None = None
        self._model: Pipeline | None = None
        self._dataset: pd.DataFrame | None = None
        self._phase2_summary: dict[str, Any] | None = None
        self._phase3_summary: dict[str, Any] | None = None
        self._phase4_global: dict[str, Any] | None = None
        self._phase4_summary: dict[str, Any] | None = None
        self._feature_names: np.ndarray | None = None
        self._explainers: list[Any] | None = None
        self._background_matrix: sparse.spmatrix | None = None
        self._explanation_lock = RLock()

    @property
    def loaded(self) -> bool:
        return self._loaded

    def load(self) -> bool:
        """Load artifacts once, failing closed when the package is incomplete."""

        if self._load_attempted:
            return self._loaded
        self._load_attempted = True
        try:
            required_paths = (
                self._model_path,
                self._dataset_path,
                self._phase2_summary_path,
                self._phase3_summary_path,
                self._phase4_global_path,
                self._phase4_summary_path,
            )
            if any(not path.is_file() for path in required_paths):
                raise FileNotFoundError("The approved analysis artifact set is incomplete")

            model = joblib.load(self._model_path)
            if not isinstance(model, Pipeline):
                raise TypeError("The approved model artifact is not a scikit-learn pipeline")
            if not {"text_preprocessor", "classifier"}.issubset(model.named_steps):
                raise ValueError("The approved model pipeline has an invalid structure")
            classifier = model.named_steps["classifier"]
            if not isinstance(classifier, OneVsRestClassifier):
                raise TypeError("The approved model is not a One-vs-Rest classifier")
            if not all(
                isinstance(estimator, LogisticRegression)
                for estimator in classifier.estimators_
            ):
                raise TypeError("The approved model estimators are not Logistic Regression")

            feature_names = np.asarray(
                model.named_steps["text_preprocessor"].get_feature_names_out(),
                dtype=str,
            )
            if len(feature_names) != len(classifier.estimators_[0].coef_[0]):
                raise ValueError("Model features and feature names do not align")

            dataset = pd.read_csv(self._dataset_path)
            required_columns = {"text_clean", "split", *LABEL_COLUMNS}
            if not required_columns.issubset(dataset.columns):
                raise ValueError("The analytical dataset has an invalid schema")
            if dataset["text_clean"].duplicated().any():
                raise ValueError("The analytical dataset contains duplicate text")

            self._model = model
            self._dataset = dataset
            self._phase2_summary = _read_json(self._phase2_summary_path)
            self._phase3_summary = _read_json(self._phase3_summary_path)
            self._phase4_global = _read_json(self._phase4_global_path)
            self._phase4_summary = _read_json(self._phase4_summary_path)
            self._feature_names = feature_names
            self._loaded = True
            return True
        except Exception as error:  # noqa: BLE001 - fail closed without exposing paths
            self._load_error = type(error).__name__
            self._loaded = False
            return False

    def _require_loaded(self) -> None:
        if not self.load():
            raise AnalysisUnavailableError

    @staticmethod
    def _score_payload(
        probabilities: np.ndarray,
        decisions: np.ndarray,
        predictions: np.ndarray,
    ) -> list[dict[str, Any]]:
        return [
            {
                "label": label,
                "predicted": bool(predictions[index]),
                "model_score_probability": float(probabilities[index]),
                "decision_score_log_odds": float(decisions[index]),
                "score_is_not_calibrated_confidence": True,
            }
            for index, label in enumerate(MODEL_LABELS)
        ]

    def _predict_arrays(
        self,
        text: str,
    ) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        self._require_loaded()
        assert self._model is not None
        probabilities = np.asarray(self._model.predict_proba([text]))[0]
        decisions = np.asarray(self._model.decision_function([text]))[0]
        predictions = np.asarray(self._model.predict([text]))[0].astype(int)
        return probabilities, decisions, predictions

    def prediction(self, text: str) -> dict[str, Any]:
        probabilities, decisions, predictions = self._predict_arrays(text)
        assert self._phase3_summary is not None
        return {
            "model_version": self._phase3_summary.get("model_version", "unknown"),
            "task": TASK,
            "predictions": self._score_payload(probabilities, decisions, predictions),
            "none_predicted": bool(predictions.sum() == 0),
            "limitations": self._limitations(),
            "responsible_use": RESPONSIBLE_USE,
        }

    def dataset_summary(self) -> dict[str, Any]:
        self._require_loaded()
        assert self._phase2_summary is not None
        rows = self._phase2_summary.get("rows", {})
        labels = self._phase2_summary.get("labels", {}).get("atomic_counts", {})
        return {
            "dataset_version": "phase2-v1",
            "source_sha256": self._phase2_summary.get("source", {}).get(
                "sha256", "unknown"
            ),
            "record_count": int(rows.get("kept", 0)),
            "split_counts": {
                str(key): int(value)
                for key, value in self._phase2_summary.get("split", {})
                .get("counts", {})
                .items()
            },
            "labels": [
                {"label": str(label), "row_count": int(count)}
                for label, count in sorted(labels.items())
            ],
            "limitations": self._limitations(),
        }

    def model_info(self) -> dict[str, Any]:
        self._require_loaded()
        assert self._phase3_summary is not None
        assert self._phase4_summary is not None
        selection = self._phase3_summary.get("selection", {})
        return {
            "model_version": self._phase3_summary.get("model_version", "unknown"),
            "task": self._phase3_summary.get("task", TASK),
            "selected_model": selection.get("selected_model", "unknown"),
            "validation_metrics": self._phase3_summary.get("validation_metrics", {}),
            "test_metrics": self._phase3_summary.get("test_metrics", {}),
            "explanation_method": self._phase4_summary.get(
                "explanation_method", EXPLANATION_METHOD
            ),
            "limitations": self._limitations(),
            "responsible_use": RESPONSIBLE_USE,
        }

    def global_explanation(self, top_k: int) -> dict[str, Any]:
        self._require_loaded()
        assert self._phase4_global is not None
        population = self._phase4_global.get("population", {})
        return {
            "model_version": self._phase4_global.get("model_version", "unknown"),
            "explanation_method": self._phase4_global.get(
                "explanation_method", EXPLANATION_METHOD
            ),
            "feature_count": int(self._phase4_global.get("feature_count", 0)),
            "rows_explained": int(population.get("rows_explained", 0)),
            "background_rows": int(population.get("background_rows", 0)),
            "labels": [
                {
                    "label": label.get("label", "unknown"),
                    "top_features": label.get("top_features", [])[:top_k],
                }
                for label in self._phase4_global.get("labels", [])
            ],
            "limitations": self._limitations(),
            "responsible_use": RESPONSIBLE_USE,
        }

    def _ensure_explainers(self) -> None:
        self._require_loaded()
        if self._explainers is not None:
            return
        with self._explanation_lock:
            if self._explainers is not None:
                return
            assert self._model is not None
            assert self._dataset is not None
            preprocessor = self._model.named_steps["text_preprocessor"]
            classifier = self._model.named_steps["classifier"]
            reference = self._dataset[
                self._dataset["split"].isin(["train", "validation"])
            ].head(self._background_rows)
            if len(reference) < 2:
                raise AnalysisUnavailableError
            background_matrix = preprocessor.transform(reference["text_clean"].tolist())
            explainers = [
                shap.LinearExplainer(estimator, background_matrix)
                for estimator in classifier.estimators_
            ]
            self._background_matrix = background_matrix
            self._explainers = explainers

    @staticmethod
    def _base_value(explanation: shap.Explanation) -> float:
        values = np.asarray(explanation.base_values)
        return float(values.reshape(-1)[0])

    def local_explanation(self, text: str, top_k: int) -> dict[str, Any]:
        self._ensure_explainers()
        assert self._model is not None
        assert self._feature_names is not None
        assert self._explainers is not None
        probabilities, decisions, predictions = self._predict_arrays(text)
        preprocessor = self._model.named_steps["text_preprocessor"]
        transformed = preprocessor.transform([text])
        explanations = []
        for index, (label, explainer) in enumerate(
            zip(MODEL_LABELS, self._explainers)
        ):
            explanation = explainer(transformed)
            values = np.asarray(explanation.values).reshape(-1)
            base_value = self._base_value(explanation)
            decision_score = float(decisions[index])
            shap_sum = float(base_value + values.sum())
            error = abs(shap_sum - decision_score)
            nonzero = np.flatnonzero(np.abs(values) > 0)
            ordered = nonzero[np.argsort(np.abs(values[nonzero]))[::-1]][:top_k]
            contributions = []
            for rank, feature_index in enumerate(ordered, start=1):
                contribution = float(values[feature_index])
                if contribution > 0:
                    direction = "increases_model_score"
                elif contribution < 0:
                    direction = "decreases_model_score"
                else:
                    direction = "no_change"
                contributions.append(
                    {
                        "rank": rank,
                        "feature": str(self._feature_names[feature_index]),
                        "tfidf_value": float(transformed[0, feature_index]),
                        "shap_value": contribution,
                        "direction": direction,
                        "model_score_probability": float(probabilities[index]),
                        "score_is_not_calibrated_confidence": True,
                    }
                )
            explanations.append(
                {
                    "label": label,
                    "predicted": bool(predictions[index]),
                    "model_score_probability": float(probabilities[index]),
                    "decision_score_log_odds": decision_score,
                    "base_value_log_odds": base_value,
                    "shap_sum_log_odds": shap_sum,
                    "additivity_error": error,
                    "contributions": contributions,
                }
            )
        assert self._phase3_summary is not None
        return {
            "model_version": self._phase3_summary.get("model_version", "unknown"),
            "explanation_method": EXPLANATION_METHOD,
            "predictions": self._score_payload(probabilities, decisions, predictions),
            "explanations": explanations,
            "limitations": self._limitations(),
            "responsible_use": RESPONSIBLE_USE,
        }

    def _limitations(self) -> list[str]:
        limitations: list[str] = []
        if self._phase3_summary:
            limitations.extend(self._phase3_summary.get("limitations", []))
        if self._phase4_summary:
            limitations.extend(self._phase4_summary.get("limitations", []))
        return list(dict.fromkeys(str(item) for item in limitations))


analysis_service = AnalysisService()


def get_analysis_service() -> AnalysisService:
    return analysis_service
