from __future__ import annotations

import argparse
import hashlib
import json
from collections.abc import Sequence
from pathlib import Path
from typing import Any

import pandas as pd

REQUIRED_COLUMNS = ("ID", "text", "labels")
PROJECT_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DATASET = PROJECT_ROOT / (
    "data/raw/external_vaccine_hesitancy/labelled_x/combined.csv"
)

_COLUMN_DESCRIPTIONS = {
    "ID": (
        "Source record identifier. It is retained for internal lineage only and "
        "must not be used as a model feature or exposed to end users."
    ),
    "text": (
        "Vaccine-related social-media text used as the candidate model input. "
        "The source language and collection context still require confirmation."
    ),
    "labels": (
        "Space-delimited annotation tags. A row may contain one or more tags; "
        "the labels are not an ordered categorical outcome."
    ),
}


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as file_handle:
        for chunk in iter(lambda: file_handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _relative_path(path: Path) -> str:
    try:
        return path.resolve().relative_to(PROJECT_ROOT).as_posix()
    except ValueError:
        return path.resolve().as_posix()


def _missing_count(series: pd.Series) -> int:
    empty_values = series.astype("string").fillna("").str.strip().eq("")
    return int(empty_values.sum())


def _label_tokens(series: pd.Series) -> list[list[str]]:
    return [
        [token for token in value.split() if token]
        for value in series.astype("string").fillna("")
    ]


def assess_dataset(dataset_path: str | Path = DEFAULT_DATASET) -> dict[str, Any]:
    """Assess the Phase 1 candidate without changing the source file.

    The assessment intentionally stops at structure and quality evidence. It does
    not clean rows, choose a model, or infer that an annotation is medical truth.
    """

    path = Path(dataset_path).expanduser()
    if not path.is_file():
        raise FileNotFoundError(f"Dataset file does not exist: {path}")
    if path.suffix.lower() != ".csv":
        raise ValueError("Phase 1 assessment currently accepts a CSV dataset")

    frame = pd.read_csv(path, dtype="string", keep_default_na=False)
    missing_columns = [column for column in REQUIRED_COLUMNS if column not in frame]
    if missing_columns:
        names = ", ".join(missing_columns)
        raise ValueError(f"Dataset is missing required columns: {names}")

    text = frame["text"]
    labels = frame["labels"]
    token_rows = _label_tokens(labels)
    atomic_counts: dict[str, int] = {}
    for row in token_rows:
        for token in row:
            atomic_counts[token] = atomic_counts.get(token, 0) + 1

    text_lengths = text.astype("string").fillna("").str.len()
    exact_label_counts = {
        str(key): int(value)
        for key, value in labels.value_counts(dropna=False).items()
    }
    label_count_distribution = {
        str(key): int(value)
        for key, value in pd.Series(map(len, token_rows)).value_counts().items()
    }

    columns = []
    for name in frame.columns:
        series = frame[name]
        columns.append(
            {
                "name": str(name),
                "dtype": str(series.dtype),
                "missing_count": _missing_count(series),
                "unique_count": int(series.nunique(dropna=False)),
                "description": _COLUMN_DESCRIPTIONS.get(
                    str(name), "Unclassified source column; review before use."
                ),
            }
        )

    id_series = frame["ID"].astype("string")
    text_series = text.astype("string")
    quality = {
        "duplicate_rows": int(frame.duplicated().sum()),
        "duplicate_ids": int(id_series.duplicated().sum()),
        "empty_text_rows": int(text_series.fillna("").str.strip().eq("").sum()),
        "empty_label_rows": int(labels.astype("string").fillna("").str.strip().eq("").sum()),
        "replacement_character_rows": int(
            text_series.fillna("").str.contains("�", regex=False).sum()
        ),
        "rows_containing_urls": int(
            text_series.fillna("").str.contains("http", case=False, regex=False).sum()
        ),
        "rows_containing_mentions": int(
            text_series.fillna("").str.contains("@", regex=False).sum()
        ),
        "rows_containing_hashtags": int(
            text_series.fillna("").str.contains("#", regex=False).sum()
        ),
        "rows_containing_non_bmp_unicode": int(
            text_series.fillna("").map(lambda value: any(ord(char) > 0xFFFF for char in value)).sum()
        ),
    }

    assessment = {
        "assessment_version": "phase1-v1",
        "path": _relative_path(path),
        "file_size_bytes": path.stat().st_size,
        "sha256": _sha256(path),
        "record_count": len(frame),
        "column_count": len(frame.columns),
        "columns": columns,
        "quality": quality,
        "text_length": {
            "minimum": int(text_lengths.min()),
            "mean": float(text_lengths.mean()),
            "median": float(text_lengths.median()),
            "p25": float(text_lengths.quantile(0.25)),
            "p75": float(text_lengths.quantile(0.75)),
            "maximum": int(text_lengths.max()),
        },
        "labels": {
            "exact_combination_count": int(labels.nunique(dropna=False)),
            "atomic_values": sorted(atomic_counts),
            "atomic_counts": dict(sorted(atomic_counts.items())),
            "exact_combination_counts": dict(
                sorted(exact_label_counts.items(), key=lambda item: (-item[1], item[0]))
            ),
            "label_count_distribution": dict(sorted(label_count_distribution.items())),
            "single_label_rows": int(sum(len(row) == 1 for row in token_rows)),
            "multi_label_rows": int(sum(len(row) > 1 for row in token_rows)),
            "none_only_rows": int(sum(row == ["none"] for row in token_rows)),
            "none_with_other_labels": int(
                sum("none" in row and len(row) > 1 for row in token_rows)
            ),
        },
        "warnings": [
            "Local files do not establish provenance, license, consent, or permitted use.",
            "Collection period, source language, sampling method, and annotator protocol are not encoded in the CSV.",
            "The labels are annotation themes, not a validated clinical outcome or binary misinformation truth label.",
            "The source identifier may be personal or pseudonymous data and must remain access-controlled.",
        ],
    }
    return assessment


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Run the non-destructive VaxInfo Phase 1 dataset assessment."
    )
    parser.add_argument(
        "dataset",
        nargs="?",
        type=Path,
        default=DEFAULT_DATASET,
        help="CSV path containing ID, text, and labels columns",
    )
    args = parser.parse_args(argv)
    print(json.dumps(assess_dataset(args.dataset), ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
