from __future__ import annotations

import joblib
import pandas as pd
import pytest

from tools.phase2_preparation import (
    MODEL_LABELS,
    assign_splits,
    clean_dataset,
    normalize_text,
    parse_labels,
    run_phase2,
)


def test_text_normalization_preserves_content_tokens():
    assert normalize_text("  Vaccine\u00a0text\n#tag  ") == "Vaccine text #tag"


def test_label_parser_canonicalizes_valid_multi_label_values():
    assert parse_labels("rushed side-effect") == ("rushed", "side-effect")
    assert parse_labels("none") == ("none",)


@pytest.mark.parametrize(
    "value,reason",
    [
        ("", "empty_label"),
        ("unknown", "unknown_label:unknown"),
        ("none side-effect", "none_with_other_label"),
        ("pharma pharma", "duplicate_label"),
    ],
)
def test_label_parser_rejects_ambiguous_values(value, reason):
    with pytest.raises(ValueError, match=reason):
        parse_labels(value)


def test_clean_dataset_excludes_source_ids_and_records_invalid_rows():
    source = pd.DataFrame(
        {
            "ID": ["one", "two", "three", "four"],
            "text": [
                "  First\u00a0post  ",
                "Second post",
                "Third post",
                "Fourth post",
            ],
            "labels": ["side-effect", "none", "none side-effect", "unknown"],
        }
    )

    cleaned, rejected, lineage, log = clean_dataset(source, source_sha256="source")

    assert source.loc[0, "text"] == "  First\u00a0post  "
    assert len(cleaned) == 2
    assert set(cleaned.columns).isdisjoint({"ID", "source_id", "source_id_sha256"})
    assert cleaned.loc[0, "text_clean"] == "First post"
    assert int(cleaned.loc[1, "label_none"]) == 1
    assert int(cleaned.loc[1, "label_side_effect"]) == 0
    assert set(rejected["rejection_reason"]) == {
        "none_with_other_label",
        "unknown_label:unknown",
    }
    assert set(lineage["status"]) == {"kept", "rejected"}
    assert log["rejected_rows"] == 2


def test_splits_are_deterministic_and_disjoint():
    rows = [
        {
            "record_key": f"row-{index:08d}",
            "text_clean": f"unique text {index}",
            "labels_normalized": MODEL_LABELS[index % len(MODEL_LABELS)],
        }
        for index in range(30)
    ]
    frame = pd.DataFrame(rows)

    first = assign_splits(frame, random_state=7)
    second = assign_splits(frame, random_state=7)

    assert first.equals(second)
    assert first.value_counts().sum() == len(frame)
    assert set(first) == {"train", "validation", "test"}
    assert not frame.assign(split=first).duplicated("record_key").any()


def test_run_phase2_writes_clean_data_and_train_fitted_pipeline(tmp_path):
    source = tmp_path / "source.csv"
    pd.DataFrame(
        {
            "ID": [f"id-{index}" for index in range(30)],
            "text": [
                f"Vaccine text group {index % 5} record {index}"
                for index in range(30)
            ],
            "labels": ["side-effect" for _ in range(30)],
        }
    ).to_csv(source, index=False)
    output = tmp_path / "phase2"

    summary = run_phase2(source, output)

    cleaned = pd.read_csv(output / "cleaned_dataset.csv")
    pipeline = joblib.load(output / "text_preprocessing.joblib")
    transformed = pipeline.transform(cleaned.loc[:1, "text_clean"].tolist())

    assert summary["rows"] == {"input": 30, "kept": 30, "rejected": 0}
    assert set(cleaned["split"]) == {"train", "validation", "test"}
    assert "ID" not in cleaned.columns
    assert transformed.shape[0] == 2
    assert transformed.shape[1] == summary["preprocessing"]["tfidf_feature_count"]
