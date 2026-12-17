from __future__ import annotations

import json

import joblib
import numpy as np
import pandas as pd
from scipy import sparse

from tools.phase2_preparation import MODEL_LABELS, build_text_preprocessor
from tools.phase3_model import run_phase3
from tools.phase4_explainability import (
    _direction,
    _local_rows,
    _top_feature_indices,
    run_phase4,
)


def test_contribution_helpers_preserve_direction_and_rank():
    values = np.array([0.0, -0.4, 0.2, 0.8])
    matrix = sparse.csr_matrix([[0.0, 0.5, 0.25, 0.75]])

    assert _direction(0.4) == "increases_model_score"
    assert _direction(-0.4) == "decreases_model_score"
    assert _direction(0.0) == "no_change"
    assert list(_top_feature_indices(values, 2)) == [3, 1]
    rows = _local_rows(
        "theme",
        values,
        np.array(["zero", "negative", "positive", "largest"]),
        matrix,
        top_k=2,
        probability=0.8,
        decision_score=1.4,
        base_value=0.6,
    )
    assert [row["feature"] for row in rows] == ["largest", "negative"]
    assert rows[0]["direction"] == "increases_model_score"
    assert rows[1]["direction"] == "decreases_model_score"
    assert rows[0]["score_is_not_calibrated_confidence"] is True


def test_run_phase4_validates_shap_additivity_on_a_fixture(tmp_path):
    phase2_dir = tmp_path / "phase2"
    phase3_dir = tmp_path / "phase3"
    phase4_dir = tmp_path / "phase4"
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

    run_phase3(phase2_dir, phase3_dir)
    summary = run_phase4(
        phase2_dir,
        phase3_dir,
        phase4_dir,
        background_rows=8,
        global_rows=8,
        top_k=3,
    )

    assert summary["validation"]["feature_names_match_model"] is True
    assert summary["validation"]["prediction_score_consistency"] is True
    assert summary["validation"]["max_additivity_error"] < 1e-8
    local = json.loads((phase4_dir / "local_explanation.json").read_text())
    assert "text_clean" not in local
    assert len(local["explanations"]) == len(MODEL_LABELS)
