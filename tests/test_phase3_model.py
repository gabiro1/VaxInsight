from __future__ import annotations

import json

import joblib
import numpy as np
import pandas as pd

from tools.phase2_preparation import MODEL_LABELS, build_text_preprocessor
from tools.phase3_model import evaluate_multilabel, run_phase3


class _FakeProbabilityModel:
    def __init__(self, predictions: np.ndarray, probabilities: np.ndarray):
        self.predictions = predictions
        self.probabilities = probabilities

    def predict(self, texts):
        return self.predictions[: len(texts)]

    def predict_proba(self, texts):
        return self.probabilities[: len(texts)]


def test_multilabel_metrics_include_label_and_calibration_diagnostics():
    targets = np.array([[1, 0], [0, 1], [1, 1], [0, 0]])
    predictions = np.array([[1, 0], [0, 1], [1, 0], [0, 0]])
    probabilities = np.array(
        [[0.8, 0.2], [0.2, 0.8], [0.7, 0.6], [0.1, 0.2]]
    )
    model = _FakeProbabilityModel(predictions, probabilities)

    summary, label_metrics, predicted, scores = evaluate_multilabel(
        model,
        ["a", "b", "c", "d"],
        targets,
        labels=["first", "second"],
    )

    assert summary["rows"] == 4
    assert summary["macro_f1"] > 0
    assert summary["score_type"] == "probability"
    assert summary["calibration"]["status"] == "diagnostic_only"
    assert list(label_metrics["label"]) == ["first", "second"]
    assert predicted.shape == targets.shape
    assert scores.shape == targets.shape


def test_run_phase3_selects_and_saves_a_pipeline(tmp_path):
    phase2_dir = tmp_path / "phase2"
    model_dir = tmp_path / "phase3"
    phase2_dir.mkdir()

    rows = []
    for index in range(110):
        label = MODEL_LABELS[index % len(MODEL_LABELS)]
        split = "train" if index < 70 else "validation" if index < 90 else "test"
        row = {
            "record_key": f"row-{index:08d}",
            "text_clean": f"vaccination theme {label} example {index}",
            "labels_normalized": label,
            "label_none": 0,
            "split": split,
        }
        row.update(
            {
                f"label_{candidate.replace('-', '_')}": int(candidate == label)
                for candidate in MODEL_LABELS
            }
        )
        rows.append(row)
    frame = pd.DataFrame(rows)
    frame.to_csv(phase2_dir / "cleaned_dataset.csv", index=False)

    preprocessor = build_text_preprocessor()
    preprocessor.fit(frame.loc[frame["split"].eq("train"), "text_clean"])
    joblib.dump(preprocessor, phase2_dir / "text_preprocessing.joblib")
    (phase2_dir / "phase2_summary.json").write_text(
        json.dumps({"source": {"sha256": "fixture"}}),
        encoding="utf-8",
    )

    summary = run_phase3(phase2_dir, model_dir)

    assert summary["selection"]["selected_model"] in {
        "logistic_regression",
        "linear_svm",
    }
    assert summary["fit"]["test_used_for_selection"] is False
    assert (model_dir / "model_pipeline.joblib").is_file()
    assert (model_dir / "model_card.md").is_file()
    predictions = pd.read_csv(model_dir / "test_predictions.csv")
    assert "text_clean" not in predictions.columns
    assert len(predictions) == 20
