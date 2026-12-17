from __future__ import annotations

import pandas as pd
import pytest

from tools.phase1_assessment import assess_dataset


def test_assessment_is_non_destructive_and_reports_multi_label_quality(tmp_path):
    dataset = tmp_path / "candidate.csv"
    frame = pd.DataFrame(
        {
            "ID": ["a", "b", "b"],
            "text": ["vaccine text", "another #tag", "another #tag"],
            "labels": ["side-effect", "pharma rushed", "pharma rushed"],
        }
    )
    frame.to_csv(dataset, index=False)
    original_bytes = dataset.read_bytes()

    assessment = assess_dataset(dataset)

    assert dataset.read_bytes() == original_bytes
    assert assessment["record_count"] == 3
    assert assessment["column_count"] == 3
    assert assessment["quality"]["duplicate_rows"] == 1
    assert assessment["quality"]["duplicate_ids"] == 1
    assert assessment["quality"]["rows_containing_hashtags"] == 2
    assert assessment["labels"]["atomic_counts"] == {
        "pharma": 2,
        "rushed": 2,
        "side-effect": 1,
    }
    assert assessment["labels"]["multi_label_rows"] == 2
    assert assessment["labels"]["exact_combination_count"] == 2


def test_assessment_rejects_a_schema_without_required_columns(tmp_path):
    dataset = tmp_path / "invalid.csv"
    dataset.write_text("id,text\n1,hello\n", encoding="utf-8")

    with pytest.raises(ValueError, match="missing required columns: ID, labels"):
        assess_dataset(dataset)
