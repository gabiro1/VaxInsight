from __future__ import annotations

import argparse
import hashlib
import json
from collections.abc import Sequence
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
import shap
from scipy import sparse
from sklearn.linear_model import LogisticRegression
from sklearn.multiclass import OneVsRestClassifier
from sklearn.pipeline import Pipeline

try:
    from tools.phase2_preparation import MODEL_LABELS, PROJECT_ROOT
except ModuleNotFoundError as error:  # Support direct execution from the tools folder.
    if error.name != "tools":
        raise
    from phase2_preparation import MODEL_LABELS, PROJECT_ROOT  # type: ignore[no-redef]


DEFAULT_PHASE3_DIR = PROJECT_ROOT / "models/external_vaccine_hesitancy/phase3"
DEFAULT_PHASE2_DIR = PROJECT_ROOT / "data/processed/external_vaccine_hesitancy/phase2"
DEFAULT_OUTPUT_DIR = PROJECT_ROOT / "models/external_vaccine_hesitancy/phase4"
LABEL_COLUMNS = tuple(f"label_{label.replace('-', '_')}" for label in MODEL_LABELS)
EXPLANATION_METHOD = "shap.LinearExplainer"
DEFAULT_BACKGROUND_ROWS = 64
DEFAULT_GLOBAL_ROWS = 128
DEFAULT_TOP_K = 10


def _write_json(path: Path, value: dict[str, Any]) -> None:
    path.write_text(
        json.dumps(value, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def _text_sha256(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def _load_inputs(
    phase2_dir: Path,
    phase3_dir: Path,
) -> tuple[pd.DataFrame, Pipeline, np.ndarray, np.ndarray]:
    dataset_path = phase2_dir / "cleaned_dataset.csv"
    model_path = phase3_dir / "model_pipeline.joblib"
    if not dataset_path.is_file():
        raise FileNotFoundError(f"Phase 2 dataset does not exist: {dataset_path}")
    if not model_path.is_file():
        raise FileNotFoundError(f"Phase 3 model does not exist: {model_path}")

    frame = pd.read_csv(dataset_path)
    required = {"record_key", "text_clean", "split", *LABEL_COLUMNS}
    missing = sorted(required.difference(frame.columns))
    if missing:
        raise ValueError("Phase 2 dataset is missing columns: " + ", ".join(missing))

    model = joblib.load(model_path)
    if not isinstance(model, Pipeline):
        raise TypeError("Phase 3 artifact must be a scikit-learn Pipeline")
    if "text_preprocessor" not in model.named_steps or "classifier" not in model.named_steps:
        raise ValueError("Phase 3 pipeline must contain text_preprocessor and classifier steps")
    classifier = model.named_steps["classifier"]
    if not isinstance(classifier, OneVsRestClassifier):
        raise TypeError("Phase 4 currently supports the selected One-vs-Rest model only")
    if not all(isinstance(estimator, LogisticRegression) for estimator in classifier.estimators_):
        raise TypeError("Phase 4 currently requires Logistic Regression estimators")

    feature_names = np.asarray(
        model.named_steps["text_preprocessor"].get_feature_names_out(),
        dtype=str,
    )
    if len(feature_names) != len(classifier.estimators_[0].coef_[0]):
        raise ValueError("SHAP feature names do not match the model coefficients")
    return frame, model, feature_names, np.asarray(classifier.estimators_)


def _base_values(explanation: shap.Explanation, rows: int) -> np.ndarray:
    values = np.asarray(explanation.base_values)
    if values.ndim == 0:
        return np.repeat(float(values), rows)
    return values.reshape(-1)[:rows]


def _direction(value: float) -> str:
    if value > 0:
        return "increases_model_score"
    if value < 0:
        return "decreases_model_score"
    return "no_change"


def _top_feature_indices(values: np.ndarray, top_k: int) -> np.ndarray:
    nonzero = np.flatnonzero(np.abs(values) > 0)
    ordered = nonzero[np.argsort(np.abs(values[nonzero]))[::-1]]
    return ordered[:top_k]


def _feature_value(matrix: sparse.spmatrix, row: int, column: int) -> float:
    return float(matrix[row, column])


def _local_rows(
    label: str,
    values: np.ndarray,
    feature_names: np.ndarray,
    transformed_input: sparse.spmatrix,
    *,
    top_k: int,
    probability: float,
    decision_score: float,
    base_value: float,
) -> list[dict[str, Any]]:
    rows = []
    for rank, index in enumerate(_top_feature_indices(values, top_k), start=1):
        contribution = float(values[index])
        rows.append(
            {
                "label": label,
                "rank": rank,
                "feature": str(feature_names[index]),
                "tfidf_value": _feature_value(transformed_input, 0, int(index)),
                "shap_value": contribution,
                "direction": _direction(contribution),
                "model_score_probability": probability,
                "score_is_not_calibrated_confidence": True,
                "decision_score_log_odds": decision_score,
                "base_value_log_odds": base_value,
                "shap_sum_log_odds": float(base_value + values.sum()),
            }
        )
    return rows


def _write_charts(
    global_rows: list[dict[str, Any]],
    local_rows: list[dict[str, Any]],
    output_dir: Path,
) -> None:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    if global_rows:
        global_frame = pd.DataFrame(global_rows)
        aggregate = (
            global_frame.groupby("feature", as_index=False)["mean_abs_shap"]
            .mean()
            .sort_values("mean_abs_shap", ascending=False)
            .head(15)
            .sort_values("mean_abs_shap")
        )
        figure, axis = plt.subplots(figsize=(9, 6))
        axis.barh(aggregate["feature"], aggregate["mean_abs_shap"], color="#1479b8")
        axis.set_title("Global SHAP importance across explanation labels")
        axis.set_xlabel("Mean absolute SHAP value (log-odds)")
        figure.tight_layout()
        figure.savefig(output_dir / "global_shap_importance.png", dpi=150)
        plt.close(figure)

    if local_rows:
        local_frame = pd.DataFrame(local_rows)
        local_frame["display_label"] = (
            local_frame["label"] + ":" + local_frame["feature"]
        )
        local_frame = local_frame.assign(
            absolute_value=local_frame["shap_value"].abs()
        ).sort_values("absolute_value", ascending=False).head(20)
        local_frame = local_frame.sort_values("shap_value")
        figure, axis = plt.subplots(figsize=(10, 7))
        colors = ["#c94c4c" if value < 0 else "#2d8a62" for value in local_frame["shap_value"]]
        axis.barh(local_frame["display_label"], local_frame["shap_value"], color=colors)
        axis.set_title("Local SHAP contributions for the selected record")
        axis.set_xlabel("SHAP value (log-odds)")
        figure.tight_layout()
        figure.savefig(output_dir / "local_shap_contributions.png", dpi=150)
        plt.close(figure)


def run_phase4(
    phase2_dir: str | Path = DEFAULT_PHASE2_DIR,
    phase3_dir: str | Path = DEFAULT_PHASE3_DIR,
    output_dir: str | Path = DEFAULT_OUTPUT_DIR,
    *,
    background_rows: int = DEFAULT_BACKGROUND_ROWS,
    global_rows: int = DEFAULT_GLOBAL_ROWS,
    top_k: int = DEFAULT_TOP_K,
    record_key: str | None = None,
) -> dict[str, Any]:
    """Generate and validate global and local SHAP explanations."""

    if background_rows < 2 or global_rows < 1 or top_k < 1:
        raise ValueError("background_rows, global_rows, and top_k must be positive")
    phase2_path = Path(phase2_dir).expanduser()
    phase3_path = Path(phase3_dir).expanduser()
    output_path = Path(output_dir).expanduser()
    output_path.mkdir(parents=True, exist_ok=True)

    frame, model, feature_names, estimators = _load_inputs(phase2_path, phase3_path)
    preprocessor = model.named_steps["text_preprocessor"]

    reference = frame[frame["split"].isin(["train", "validation"])]
    test_frame = frame[frame["split"].eq("test")]
    global_frame = (
        test_frame.sample(n=global_rows, random_state=42)
        if len(test_frame) > global_rows
        else test_frame
    )
    if len(reference) < background_rows:
        raise ValueError("Not enough non-test rows for the SHAP background sample")
    if global_frame.empty:
        raise ValueError("No test rows are available for the global explanation sample")

    if record_key is None:
        local_frame = test_frame.iloc[[0]]
    else:
        selected = frame[frame["record_key"].eq(record_key)]
        if selected.empty:
            raise ValueError(f"Record key does not exist: {record_key}")
        local_frame = selected.iloc[[0]]

    background_frame = reference.head(background_rows)
    background_matrix = preprocessor.transform(background_frame["text_clean"].tolist())
    global_matrix = preprocessor.transform(global_frame["text_clean"].tolist())
    local_matrix = preprocessor.transform(local_frame["text_clean"].tolist())
    explanation_matrix = sparse.vstack([global_matrix, local_matrix], format="csr")
    global_count = len(global_frame)

    probabilities = model.predict_proba(local_frame["text_clean"].tolist())[0]
    predictions = model.predict(local_frame["text_clean"].tolist())[0].astype(int)
    global_predictions = model.predict(global_frame["text_clean"].tolist()).astype(int)
    local_explanations: list[dict[str, Any]] = []
    global_explanations: list[dict[str, Any]] = []
    global_csv_rows: list[dict[str, Any]] = []
    local_csv_rows: list[dict[str, Any]] = []
    additivity_errors: list[float] = []
    prediction_consistency: list[bool] = []

    for label_index, label in enumerate(MODEL_LABELS):
        estimator = estimators[label_index]
        explainer = shap.LinearExplainer(estimator, background_matrix)
        explanation = explainer(explanation_matrix)
        values = np.asarray(explanation.values)
        if values.ndim != 2 or values.shape[1] != len(feature_names):
            raise ValueError(f"SHAP output shape is invalid for label {label}")

        bases = _base_values(explanation, explanation_matrix.shape[0])
        decisions = np.asarray(estimator.decision_function(explanation_matrix)).reshape(-1)
        shap_sums = bases + values.sum(axis=1)
        errors = np.abs(shap_sums - decisions)
        additivity_errors.extend(errors.tolist())
        prediction_consistency.extend(
            (decisions[:global_count] >= 0).astype(int)
            == global_predictions[:, label_index]
        )
        prediction_consistency.append(
            bool((decisions[-1] >= 0) == predictions[label_index])
        )

        global_values = values[:global_count]
        mean_abs = np.mean(np.abs(global_values), axis=0)
        mean_value = np.mean(global_values, axis=0)
        nonzero_fraction = np.mean(global_values != 0, axis=0)
        top_indices = _top_feature_indices(mean_abs, top_k)
        label_global_rows = []
        for rank, index in enumerate(top_indices, start=1):
            row = {
                "label": label,
                "rank": rank,
                "feature": str(feature_names[index]),
                "mean_abs_shap": float(mean_abs[index]),
                "mean_shap": float(mean_value[index]),
                "nonzero_fraction": float(nonzero_fraction[index]),
            }
            label_global_rows.append(row)
            global_csv_rows.append(row)
        global_explanations.append(
            {
                "label": label,
                "top_features": label_global_rows,
                "interpretation": (
                    "These are model-associated feature contributions in log-odds; "
                    "they do not establish causation or claim truth."
                ),
            }
        )

        local_rows = _local_rows(
            label,
            values[-1],
            feature_names,
            local_matrix,
            top_k=top_k,
            probability=float(probabilities[label_index]),
            decision_score=float(decisions[-1]),
            base_value=float(bases[-1]),
        )
        local_csv_rows.extend(local_rows)
        local_explanations.append(
            {
                "label": label,
                "predicted": bool(predictions[label_index]),
                "model_score_probability": float(probabilities[label_index]),
                "score_is_not_calibrated_confidence": True,
                "decision_score_log_odds": float(decisions[-1]),
                "base_value_log_odds": float(bases[-1]),
                "shap_sum_log_odds": float(shap_sums[-1]),
                "additivity_error": float(errors[-1]),
                "top_contributions": local_rows,
            }
        )

    global_csv = pd.DataFrame(global_csv_rows)
    global_csv.to_csv(output_path / "global_feature_importance.csv", index=False)
    pd.DataFrame(local_csv_rows).to_csv(
        output_path / "local_feature_contributions.csv", index=False
    )

    source_summary_path = phase3_path / "phase3_summary.json"
    phase3_summary = {}
    if source_summary_path.is_file():
        phase3_summary = json.loads(source_summary_path.read_text(encoding="utf-8"))
    model_version = phase3_summary.get("model_version", "unknown")
    source_sha256 = phase3_summary.get("source", {}).get("sha256", "unknown")
    local_text = str(local_frame.iloc[0]["text_clean"])
    local_payload = {
        "model_version": model_version,
        "explanation_method": EXPLANATION_METHOD,
        "record_key": str(local_frame.iloc[0]["record_key"]),
        "input_text_sha256": _text_sha256(local_text),
        "input_split": str(local_frame.iloc[0]["split"]),
        "predicted_labels": [
            label for label, value in zip(MODEL_LABELS, predictions) if value
        ],
        "none_predicted": bool(predictions.sum() == 0),
        "explanations": local_explanations,
        "responsible_use": (
            "Contributions describe associations learned by this model. They do not "
            "prove causation, medical truth, or misinformation."
        ),
    }
    global_payload = {
        "model_version": model_version,
        "explanation_method": EXPLANATION_METHOD,
        "source_sha256": source_sha256,
        "population": {
            "split": "test",
            "rows_explained": global_count,
            "sampling": "deterministic random sample with random_state=42",
            "background_split": "train plus validation",
            "background_rows": len(background_frame),
        },
        "feature_count": len(feature_names),
        "labels": global_explanations,
        "responsible_use": (
            "Global importance summarizes model behavior for this sample. It does "
            "not establish feature causation or medical significance."
        ),
    }
    _write_json(output_path / "global_explanation.json", global_payload)
    _write_json(output_path / "local_explanation.json", local_payload)

    consistency = {
        "feature_name_count": len(feature_names),
        "model_feature_count": len(estimators[0].coef_[0]),
        "feature_names_match_model": len(feature_names) == len(estimators[0].coef_[0]),
        "max_additivity_error": float(max(additivity_errors)),
        "mean_additivity_error": float(np.mean(additivity_errors)),
        "prediction_score_consistency": bool(all(prediction_consistency)),
        "global_rows_checked": global_count,
        "local_rows_checked": 1,
        "explanation_method": EXPLANATION_METHOD,
        "score_space": "log_odds for each binary Logistic Regression estimator",
    }
    _write_json(output_path / "explanation_validation.json", consistency)
    _write_charts(global_csv_rows, local_csv_rows, output_path)

    summary = {
        "phase": "4",
        "model_version": model_version,
        "source_sha256": source_sha256,
        "explanation_method": EXPLANATION_METHOD,
        "samples": {
            "background_rows": len(background_frame),
            "global_rows": global_count,
            "local_record_key": str(local_frame.iloc[0]["record_key"]),
        },
        "feature_count": len(feature_names),
        "validation": consistency,
        "artifacts": {
            "global_explanation": "global_explanation.json",
            "local_explanation": "local_explanation.json",
            "global_feature_importance": "global_feature_importance.csv",
            "local_feature_contributions": "local_feature_contributions.csv",
            "validation": "explanation_validation.json",
            "global_chart": "global_shap_importance.png",
            "local_chart": "local_shap_contributions.png",
        },
        "limitations": [
            "SHAP values explain model log-odds contributions, not causal effects or medical truth.",
            "Global explanations summarize a deterministic sample of the held-out test split.",
            "Local explanations contain feature tokens and require privacy and language review before API exposure.",
            "The model score is not calibrated confidence and should not be shown as certainty.",
            "Low-support labels may have unstable explanations and must be reviewed cautiously.",
        ],
    }
    _write_json(output_path / "phase4_summary.json", summary)
    return summary


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Generate and validate Phase 4 SHAP global and local explanations."
    )
    parser.add_argument("--phase2-dir", type=Path, default=DEFAULT_PHASE2_DIR)
    parser.add_argument("--phase3-dir", type=Path, default=DEFAULT_PHASE3_DIR)
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_OUTPUT_DIR)
    parser.add_argument("--background-rows", type=int, default=DEFAULT_BACKGROUND_ROWS)
    parser.add_argument("--global-rows", type=int, default=DEFAULT_GLOBAL_ROWS)
    parser.add_argument("--top-k", type=int, default=DEFAULT_TOP_K)
    parser.add_argument("--record-key", default=None)
    args = parser.parse_args(argv)
    summary = run_phase4(
        args.phase2_dir,
        args.phase3_dir,
        args.output_dir,
        background_rows=args.background_rows,
        global_rows=args.global_rows,
        top_k=args.top_k,
        record_key=args.record_key,
    )
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
