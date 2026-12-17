from __future__ import annotations

import argparse
import json
from collections.abc import Sequence
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.base import clone
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    brier_score_loss,
    hamming_loss,
    multilabel_confusion_matrix,
    precision_recall_fscore_support,
    roc_auc_score,
)
from sklearn.multiclass import OneVsRestClassifier
from sklearn.pipeline import Pipeline
from sklearn.svm import LinearSVC

try:
    from tools.phase2_preparation import (
        DEFAULT_OUTPUT_DIR as DEFAULT_PHASE2_DIR,
    )
    from tools.phase2_preparation import (
        MODEL_LABELS,
        PROJECT_ROOT,
    )
except ModuleNotFoundError as error:  # Support direct execution from the tools folder.
    if error.name != "tools":
        raise
    from phase2_preparation import (  # type: ignore[no-redef]
        DEFAULT_OUTPUT_DIR as DEFAULT_PHASE2_DIR,
    )
    from phase2_preparation import (
        MODEL_LABELS,
        PROJECT_ROOT,
    )


DEFAULT_MODEL_DIR = PROJECT_ROOT / "models/external_vaccine_hesitancy/phase3"
LABEL_COLUMNS = tuple(f"label_{label.replace('-', '_')}" for label in MODEL_LABELS)
MODEL_VERSION = "phase3-v1"


def _write_json(path: Path, value: dict[str, Any]) -> None:
    path.write_text(
        json.dumps(value, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def _load_phase2_data(phase2_dir: Path) -> tuple[pd.DataFrame, Pipeline]:
    dataset_path = phase2_dir / "cleaned_dataset.csv"
    pipeline_path = phase2_dir / "text_preprocessing.joblib"
    if not dataset_path.is_file():
        raise FileNotFoundError(f"Phase 2 dataset does not exist: {dataset_path}")
    if not pipeline_path.is_file():
        raise FileNotFoundError(f"Phase 2 preprocessing pipeline does not exist: {pipeline_path}")

    frame = pd.read_csv(dataset_path)
    required_columns = {"record_key", "text_clean", "split", *LABEL_COLUMNS}
    missing_columns = sorted(required_columns.difference(frame.columns))
    if missing_columns:
        raise ValueError(
            "Phase 2 dataset is missing required columns: "
            + ", ".join(missing_columns)
        )
    if frame["record_key"].duplicated().any():
        raise ValueError("Phase 2 record keys must be unique")
    if frame["text_clean"].duplicated().any():
        raise ValueError("Phase 2 text must be unique before model training")
    if set(frame["split"]) != {"train", "validation", "test"}:
        raise ValueError("Phase 2 data must contain train, validation, and test splits")

    target = frame[list(LABEL_COLUMNS)]
    if not target.isin([0, 1]).all().all():
        raise ValueError("Phase 2 target columns must contain only binary values")
    if any(target[column].nunique() < 2 for column in LABEL_COLUMNS):
        raise ValueError("Every model label must contain both positive and negative rows")

    preprocessor = joblib.load(pipeline_path)
    if not isinstance(preprocessor, Pipeline):
        raise TypeError("Phase 2 preprocessing artifact must be a scikit-learn Pipeline")
    return frame, preprocessor


def _model_candidates() -> dict[str, Any]:
    return {
        "logistic_regression": OneVsRestClassifier(
            LogisticRegression(
                C=1.0,
                class_weight="balanced",
                max_iter=2000,
                solver="liblinear",
            ),
            n_jobs=1,
        ),
        "linear_svm": OneVsRestClassifier(
            LinearSVC(
                C=1.0,
                class_weight="balanced",
                max_iter=2000,
            ),
            n_jobs=1,
        ),
    }


def _build_model_pipeline(preprocessor: Pipeline, estimator: Any) -> Pipeline:
    return Pipeline(
        [
            ("text_preprocessor", clone(preprocessor)),
            ("classifier", estimator),
        ]
    )


def _decision_scores(model: Pipeline, texts: Sequence[str]) -> np.ndarray:
    if hasattr(model, "predict_proba"):
        scores = model.predict_proba(list(texts))
    elif hasattr(model, "decision_function"):
        scores = model.decision_function(list(texts))
    else:
        raise ValueError("Model does not expose probabilities or decision scores")
    scores = np.asarray(scores)
    if scores.ndim == 1:
        scores = scores.reshape(-1, 1)
    return scores


def _safe_auc(metric, y_true: np.ndarray, scores: np.ndarray) -> float | None:
    try:
        return float(metric(y_true, scores, average="macro"))
    except ValueError:
        return None


def _calibration_diagnostic(
    targets: np.ndarray,
    scores: np.ndarray,
    score_type: str,
) -> dict[str, Any]:
    if score_type != "probability" or np.any(scores < 0) or np.any(scores > 1):
        return {
            "status": "not_available",
            "reason": "The selected score is not a probability output.",
            "post_hoc_calibration": False,
        }
    brier_scores = [
        brier_score_loss(targets[:, index], scores[:, index])
        for index in range(targets.shape[1])
    ]
    return {
        "status": "diagnostic_only",
        "brier_score_macro": float(np.mean(brier_scores)),
        "post_hoc_calibration": False,
        "note": "The score is not approved as user-facing confidence.",
    }


def evaluate_multilabel(
    model: Pipeline,
    texts: Sequence[str],
    targets: np.ndarray,
    *,
    labels: Sequence[str] = MODEL_LABELS,
) -> tuple[dict[str, Any], pd.DataFrame, np.ndarray, np.ndarray]:
    """Evaluate multi-label predictions without treating them as one class."""

    predictions = np.asarray(model.predict(list(texts))).astype(int)
    scores = _decision_scores(model, texts)
    score_type = "probability" if hasattr(model, "predict_proba") else "decision_function"
    precision, recall, f1, support = precision_recall_fscore_support(
        targets,
        predictions,
        average=None,
        zero_division=0,
    )
    micro_precision, micro_recall, micro_f1, _ = precision_recall_fscore_support(
        targets,
        predictions,
        average="micro",
        zero_division=0,
    )
    macro_precision, macro_recall, macro_f1, _ = precision_recall_fscore_support(
        targets,
        predictions,
        average="macro",
        zero_division=0,
    )
    weighted_precision, weighted_recall, weighted_f1, _ = (
        precision_recall_fscore_support(
            targets,
            predictions,
            average="weighted",
            zero_division=0,
        )
    )
    label_metrics = pd.DataFrame(
        {
            "label": list(labels),
            "precision": precision,
            "recall": recall,
            "f1": f1,
            "support": support.astype(int),
        }
    )
    summary = {
        "rows": len(targets),
        "macro_precision": float(macro_precision),
        "macro_recall": float(macro_recall),
        "macro_f1": float(macro_f1),
        "micro_precision": float(micro_precision),
        "micro_recall": float(micro_recall),
        "micro_f1": float(micro_f1),
        "weighted_precision": float(weighted_precision),
        "weighted_recall": float(weighted_recall),
        "weighted_f1": float(weighted_f1),
        "hamming_loss": float(hamming_loss(targets, predictions)),
        "subset_accuracy": float(accuracy_score(targets, predictions)),
        "roc_auc_macro": _safe_auc(roc_auc_score, targets, scores),
        "average_precision_macro": _safe_auc(
            average_precision_score, targets, scores
        ),
        "score_type": score_type,
        "calibration": _calibration_diagnostic(targets, scores, score_type),
    }
    return summary, label_metrics, predictions, scores


def _label_text(targets: np.ndarray, labels: Sequence[str]) -> list[str]:
    rendered = []
    for row in targets:
        values = [label for label, value in zip(labels, row) if value]
        rendered.append(" ".join(values) if values else "none")
    return rendered


def _write_confusion_matrix_chart(
    matrix: np.ndarray,
    labels: Sequence[str],
    output_path: Path,
) -> None:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    figure, axes = plt.subplots(3, 4, figsize=(12, 8))
    for axis, label, values in zip(axes.flat, labels, matrix):
        axis.imshow(values, cmap="Blues")
        axis.set_title(label, fontsize=9)
        axis.set_xticks([0, 1], labels=["negative", "positive"], rotation=45)
        axis.set_yticks([0, 1], labels=["negative", "positive"])
        for row in range(2):
            for column in range(2):
                axis.text(column, row, int(values[row, column]), ha="center", va="center")
    axes.flat[-1].axis("off")
    figure.suptitle("Selected model test confusion matrices")
    figure.tight_layout()
    figure.savefig(output_path, dpi=150)
    plt.close(figure)


def _write_model_card(
    path: Path,
    summary: dict[str, Any],
    test_label_metrics: pd.DataFrame,
) -> None:
    selected = summary["selection"]["selected_model"]
    test = summary["test_metrics"]
    calibration = test["calibration"]
    brier_score = calibration.get("brier_score_macro")
    brier_display = (
        f"{brier_score:.4f}" if isinstance(brier_score, (int, float)) else "Unavailable"
    )
    label_rows = "\n".join(
        f"| `{row.label}` | {row.precision:.4f} | {row.recall:.4f} | "
        f"{row.f1:.4f} | {int(row.support)} |"
        for row in test_label_metrics.itertuples()
    )
    content = f"""# Phase 3 Model Card

**Version:** `{MODEL_VERSION}`
**Selected model:** `{selected}`
**Task:** Multi-label classification of annotation themes in vaccine-related social-media text

## Intended Use

The model estimates which approved annotation themes are associated with an
input text. It is a research decision-support component. It is not a medical
diagnostic system, a vaccination recommender, a verified misinformation judge,
or a replacement for qualified human review.

## Data And Training

- Source hash: `{summary['source']['sha256']}`
- Training rows: {summary['fit']['training_rows']}
- Validation rows used for model selection: {summary['fit']['validation_rows']}
- Final test rows: {summary['fit']['test_rows']}
- Model labels: {", ".join(f"`{label}`" for label in MODEL_LABELS)}
- `none` is represented as no positive theme label.
- The final pipeline is refit on train plus validation; the test split remains held out.

## Test Metrics

| Metric | Value |
|---|---:|
| Macro precision | {test['macro_precision']:.4f} |
| Macro recall | {test['macro_recall']:.4f} |
| Macro F1 | {test['macro_f1']:.4f} |
| Micro F1 | {test['micro_f1']:.4f} |
| Weighted F1 | {test['weighted_f1']:.4f} |
| Hamming loss | {test['hamming_loss']:.4f} |
| Exact-set accuracy | {test['subset_accuracy']:.4f} |
| Macro ROC-AUC | {test['roc_auc_macro'] if test['roc_auc_macro'] is not None else 'Unavailable'} |
| Macro average precision | {test['average_precision_macro'] if test['average_precision_macro'] is not None else 'Unavailable'} |
| Score type | {test['score_type']} |
| Brier score macro (diagnostic) | {brier_display} |

### Per-label Metrics

| Label | Precision | Recall | F1 | Support |
|---|---:|---:|---:|---:|
{label_rows}

## Limitations

- The source provenance, license, language, population, and annotation protocol
  require confirmation outside the local CSV.
- The labels are annotation themes and must not be interpreted as medical truth
  or causal claims.
- Scores are not calibrated confidence values and must not be shown as clinical
  certainty.
- The Brier score is a diagnostic check only; no post-hoc calibration was
  applied.
- The data is imbalanced, especially for the `religious` label.
- Performance may not generalize to Rwanda, Kinyarwanda, other platforms, or
  current vaccine discourse.
- A qualified reviewer must approve any user-facing interpretation.
"""
    path.write_text(content, encoding="utf-8")


def run_phase3(
    phase2_dir: str | Path = DEFAULT_PHASE2_DIR,
    model_dir: str | Path = DEFAULT_MODEL_DIR,
    *,
    random_state: int = 42,
) -> dict[str, Any]:
    """Train, compare, validate, and save the selected Phase 3 model."""

    phase2_path = Path(phase2_dir).expanduser()
    output_path = Path(model_dir).expanduser()
    output_path.mkdir(parents=True, exist_ok=True)
    frame, phase2_preprocessor = _load_phase2_data(phase2_path)

    train_frame = frame[frame["split"].eq("train")]
    validation_frame = frame[frame["split"].eq("validation")]
    test_frame = frame[frame["split"].eq("test")]
    train_targets = train_frame[list(LABEL_COLUMNS)].to_numpy(dtype=int)
    validation_targets = validation_frame[list(LABEL_COLUMNS)].to_numpy(dtype=int)
    test_targets = test_frame[list(LABEL_COLUMNS)].to_numpy(dtype=int)

    candidates = _model_candidates()
    comparisons: list[dict[str, Any]] = []
    for name, estimator in candidates.items():
        model = _build_model_pipeline(phase2_preprocessor, estimator)
        model.fit(train_frame["text_clean"].tolist(), train_targets)
        metrics, _, _, _ = evaluate_multilabel(
            model,
            validation_frame["text_clean"].tolist(),
            validation_targets,
        )
        comparisons.append({"model": name, **metrics})

    comparisons.sort(
        key=lambda row: (row["macro_f1"], row["micro_f1"]),
        reverse=True,
    )
    selected_name = comparisons[0]["model"]

    final_model = _build_model_pipeline(
        phase2_preprocessor,
        _model_candidates()[selected_name],
    )
    fit_frame = frame[frame["split"].isin(["train", "validation"])]
    fit_targets = fit_frame[list(LABEL_COLUMNS)].to_numpy(dtype=int)
    final_model.fit(fit_frame["text_clean"].tolist(), fit_targets)
    test_metrics, test_label_metrics, test_predictions, _ = (
        evaluate_multilabel(
            final_model,
            test_frame["text_clean"].tolist(),
            test_targets,
        )
    )

    model_path = output_path / "model_pipeline.joblib"
    joblib.dump(final_model, model_path)
    pd.DataFrame(comparisons).to_csv(output_path / "model_comparison.csv", index=False)
    test_label_metrics.to_csv(output_path / "test_label_metrics.csv", index=False)

    confusion = multilabel_confusion_matrix(test_targets, test_predictions)
    confusion_rows = []
    for label, values in zip(MODEL_LABELS, confusion):
        confusion_rows.append(
            {
                "label": label,
                "true_negative": int(values[0, 0]),
                "false_positive": int(values[0, 1]),
                "false_negative": int(values[1, 0]),
                "true_positive": int(values[1, 1]),
            }
        )
    pd.DataFrame(confusion_rows).to_csv(
        output_path / "test_confusion_matrices.csv", index=False
    )
    _write_confusion_matrix_chart(
        confusion,
        MODEL_LABELS,
        output_path / "test_confusion_matrices.png",
    )

    prediction_output = pd.DataFrame(
        {
            "record_key": test_frame["record_key"].tolist(),
            "true_labels": _label_text(test_targets, MODEL_LABELS),
            "predicted_labels": _label_text(test_predictions, MODEL_LABELS),
            "predicted_none": (test_predictions.sum(axis=1) == 0).astype(int),
        }
    )
    prediction_output.to_csv(output_path / "test_predictions.csv", index=False)

    source_summary = phase2_path / "phase2_summary.json"
    source_sha256 = "unknown"
    if source_summary.is_file():
        source_sha256 = json.loads(source_summary.read_text(encoding="utf-8"))[
            "source"
        ]["sha256"]
    summary = {
        "phase": "3",
        "model_version": MODEL_VERSION,
        "task": "multi-label text classification of vaccine annotation themes",
        "source": {"sha256": source_sha256},
        "fit": {
            "training_rows": len(train_frame),
            "validation_rows": len(validation_frame),
            "test_rows": len(test_frame),
            "final_training_rows": len(fit_frame),
            "random_state": random_state,
            "test_used_for_selection": False,
        },
        "selection": {
            "criterion": "highest validation macro F1, then validation micro F1",
            "selected_model": selected_name,
            "candidates": comparisons,
        },
        "validation_metrics": next(
            row for row in comparisons if row["model"] == selected_name
        ),
        "test_metrics": test_metrics,
        "test_label_metrics": test_label_metrics.to_dict(orient="records"),
        "preprocessing": {
            "artifact": "../data/processed/external_vaccine_hesitancy/phase2/text_preprocessing.joblib",
            "final_fit_scope": "train plus validation; test held out",
        },
        "artifacts": {
            "model_pipeline": model_path.name,
            "model_comparison": "model_comparison.csv",
            "test_label_metrics": "test_label_metrics.csv",
            "test_confusion_matrices": "test_confusion_matrices.csv",
            "test_predictions": "test_predictions.csv",
            "model_card": "model_card.md",
        },
        "limitations": [
            "The model is not a medical diagnostic system or verified misinformation detector.",
            "The source provenance, language, population, license, and annotation protocol remain unconfirmed.",
            "Scores are not calibrated confidence values and are not suitable for clinical certainty.",
            "No SHAP explanation or user-facing response has been implemented in Phase 3.",
        ],
        "software": {
            "pandas": pd.__version__,
            "scikit_learn": sklearn.__version__,
        },
    }
    _write_json(output_path / "phase3_summary.json", summary)
    _write_model_card(output_path / "model_card.md", summary, test_label_metrics)
    return summary


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Train and validate the VaxInfo Phase 3 model candidates."
    )
    parser.add_argument("--phase2-dir", type=Path, default=DEFAULT_PHASE2_DIR)
    parser.add_argument("--model-dir", type=Path, default=DEFAULT_MODEL_DIR)
    parser.add_argument("--random-state", type=int, default=42)
    args = parser.parse_args(argv)
    summary = run_phase3(
        args.phase2_dir,
        args.model_dir,
        random_state=args.random_state,
    )
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
