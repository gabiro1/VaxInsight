from __future__ import annotations

import argparse
import hashlib
import json
import unicodedata
from collections import Counter
from collections.abc import Sequence
from pathlib import Path
from typing import Any

import joblib
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

try:
    from tools.phase1_assessment import DEFAULT_DATASET, PROJECT_ROOT, REQUIRED_COLUMNS
except ModuleNotFoundError as error:  # Support direct execution from the tools folder.
    if error.name != "tools":
        raise
    from phase1_assessment import DEFAULT_DATASET, PROJECT_ROOT, REQUIRED_COLUMNS


DEFAULT_OUTPUT_DIR = PROJECT_ROOT / "data/processed/external_vaccine_hesitancy/phase2"

# The order is fixed so that label encoding remains stable between runs.
LABEL_ORDER = (
    "conspiracy",
    "country",
    "ineffective",
    "ingredients",
    "mandatory",
    "none",
    "pharma",
    "political",
    "religious",
    "rushed",
    "side-effect",
    "unnecessary",
)
MODEL_LABELS = tuple(label for label in LABEL_ORDER if label != "none")
MIN_COMBINATION_COUNT_FOR_STRATIFICATION = 5


class LabelParseError(ValueError):
    """Raised when a source label value violates the approved label schema."""


def _file_sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as file_handle:
        for chunk in iter(lambda: file_handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _value_sha256(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def _repo_relative_path(path: Path) -> str:
    try:
        return path.resolve().relative_to(PROJECT_ROOT).as_posix()
    except ValueError:
        return path.resolve().as_posix()


def normalize_text(value: object) -> str:
    """Apply lossless-for-content Unicode and whitespace normalization."""

    if value is None or pd.isna(value):
        return ""
    normalized = unicodedata.normalize("NFKC", str(value))
    return " ".join(normalized.split())


def parse_labels(value: object) -> tuple[str, ...]:
    """Parse and canonically order one source label set."""

    if value is None or pd.isna(value):
        raise LabelParseError("missing_label")

    tokens = str(value).split()
    if not tokens:
        raise LabelParseError("empty_label")
    if len(tokens) != len(set(tokens)):
        raise LabelParseError("duplicate_label")

    unknown = sorted(set(tokens).difference(LABEL_ORDER))
    if unknown:
        raise LabelParseError(f"unknown_label:{','.join(unknown)}")
    if "none" in tokens and len(tokens) > 1:
        raise LabelParseError("none_with_other_label")

    return tuple(label for label in LABEL_ORDER if label in tokens)


def _labels_to_string(labels: tuple[str, ...]) -> str:
    return " ".join(labels)


def _initial_record(
    row: pd.Series,
    source_row_number: int,
) -> dict[str, Any]:
    source_id = "" if pd.isna(row["ID"]) else str(row["ID"])
    text_clean = normalize_text(row["text"])
    reasons: list[str] = []

    if not source_id.strip():
        reasons.append("empty_id")
    if not text_clean:
        reasons.append("empty_text_after_normalization")
    if "�" in text_clean:
        reasons.append("replacement_character")

    labels: tuple[str, ...] = ()
    try:
        labels = parse_labels(row["labels"])
    except LabelParseError as error:
        reasons.append(str(error))

    return {
        "record_key": f"row-{source_row_number:08d}",
        "source_row_number": source_row_number,
        "source_id_sha256": _value_sha256(source_id),
        "source_id": source_id,
        "text_clean": text_clean,
        "labels_normalized": _labels_to_string(labels),
        "label_tokens": labels,
        "rejection_reason": ";".join(reasons),
    }


def _append_reason(frame: pd.DataFrame, mask: pd.Series, reason: str) -> None:
    existing = frame.loc[mask, "rejection_reason"].astype("string")
    frame.loc[mask, "rejection_reason"] = existing.where(
        existing.eq(""), existing + ";"
    ) + reason


def _text_length_bounds(lengths: pd.Series) -> tuple[float, float, float, float]:
    first_quartile = float(lengths.quantile(0.25))
    third_quartile = float(lengths.quantile(0.75))
    interquartile_range = third_quartile - first_quartile
    return (
        first_quartile,
        third_quartile,
        first_quartile - 1.5 * interquartile_range,
        third_quartile + 1.5 * interquartile_range,
    )


def clean_dataset(
    frame: pd.DataFrame,
    *,
    source_sha256: str = "",
) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame, dict[str, Any]]:
    """Clean and encode a source frame without mutating it.

    The returned analytical frame contains no original source ID. The lineage
    frame contains only a row key and a one-way ID hash for controlled local
    reconciliation.
    """

    missing_columns = [column for column in REQUIRED_COLUMNS if column not in frame]
    if missing_columns:
        names = ", ".join(missing_columns)
        raise ValueError(f"Dataset is missing required columns: {names}")

    source = frame.loc[:, list(REQUIRED_COLUMNS)].copy(deep=True)
    records = [
        _initial_record(row, source_row_number)
        for source_row_number, (_, row) in enumerate(source.iterrows(), start=1)
    ]
    working = pd.DataFrame(records)
    working["text_length"] = working["text_clean"].str.len()
    raw_text = source["text"].astype("string").fillna("").reset_index(drop=True)
    raw_labels = source["labels"].astype("string").fillna("").reset_index(drop=True)
    transformations_text_changed = int(
        raw_text.ne(working["text_clean"].reset_index(drop=True)).sum()
    )
    transformations_labels_changed = int(
        raw_labels.ne(working["labels_normalized"].reset_index(drop=True)).sum()
    )

    valid = working["rejection_reason"].eq("")
    conflicting_texts = (
        working.loc[valid]
        .groupby("text_clean", dropna=False)["labels_normalized"]
        .nunique()
    )
    conflicting_texts = set(conflicting_texts[conflicting_texts > 1].index)
    _append_reason(
        working,
        valid & working["text_clean"].isin(conflicting_texts),
        "conflicting_text_labels",
    )

    valid = working["rejection_reason"].eq("")
    duplicate_ids = working.loc[valid, "source_id"].duplicated(keep="first")
    _append_reason(working, duplicate_ids.reindex(working.index, fill_value=False), "duplicate_id")

    valid = working["rejection_reason"].eq("")
    duplicate_fingerprints = (
        working.loc[valid, ["text_clean", "labels_normalized"]]
        .astype("string")
        .agg("\x1f".join, axis=1)
        .duplicated(keep="first")
    )
    _append_reason(
        working,
        duplicate_fingerprints.reindex(working.index, fill_value=False),
        "duplicate_normalized_record",
    )

    valid = working["rejection_reason"].eq("")
    valid_lengths = working.loc[valid, "text_length"]
    if valid_lengths.empty:
        raise ValueError("No valid records remain after Phase 2 quality checks")
    q1, q3, lower_bound, upper_bound = _text_length_bounds(valid_lengths)
    outlier_mask = valid & (
        working["text_length"].lt(lower_bound)
        | working["text_length"].gt(upper_bound)
    )
    working["text_length_outlier"] = outlier_mask

    kept = working[working["rejection_reason"].eq("")].copy()
    kept["label_none"] = kept["label_tokens"].map(lambda labels: int(labels == ("none",)))
    for label in MODEL_LABELS:
        column = f"label_{label.replace('-', '_')}"
        kept[column] = kept["label_tokens"].map(lambda labels, item=label: int(item in labels))

    label_columns = [f"label_{label.replace('-', '_')}" for label in MODEL_LABELS]
    clean_columns = [
        "record_key",
        "text_clean",
        "labels_normalized",
        "label_none",
        "text_length_outlier_review",
        *label_columns,
    ]
    kept["text_length_outlier_review"] = kept["text_length_outlier"]
    cleaned = kept[clean_columns].reset_index(drop=True)

    rejected_columns = [
        "record_key",
        "source_row_number",
        "source_id_sha256",
        "labels_normalized",
        "text_length",
        "rejection_reason",
    ]
    rejected = working[working["rejection_reason"].ne("")][rejected_columns].copy()
    rejected = rejected.reset_index(drop=True)

    lineage = working[
        ["record_key", "source_row_number", "source_id_sha256", "rejection_reason"]
    ].copy()
    lineage["status"] = lineage["rejection_reason"].map(
        lambda reason: "kept" if not reason else "rejected"
    )
    lineage["source_sha256"] = source_sha256
    lineage = lineage[
        [
            "record_key",
            "source_row_number",
            "source_id_sha256",
            "source_sha256",
            "status",
            "rejection_reason",
        ]
    ]

    rejection_counts = Counter(
        reason
        for value in working["rejection_reason"]
        if value
        for reason in value.split(";")
    )
    transformations = {
        "phase": "2",
        "source_sha256": source_sha256,
        "input_rows": len(source),
        "kept_rows": len(cleaned),
        "rejected_rows": len(rejected),
        "rejection_counts": dict(sorted(rejection_counts.items())),
        "normalization_changes": {
            "text_rows_changed": transformations_text_changed,
            "label_rows_canonicalized": transformations_labels_changed,
        },
        "text_length_outlier_rows_review_only": int(outlier_mask.sum()),
        "text_length_iqr": {
            "q1": q1,
            "q3": q3,
            "lower_review_bound": lower_bound,
            "upper_review_bound": upper_bound,
        },
        "rules": [
            "Normalize text with Unicode NFKC and collapse whitespace; preserve URLs, mentions, hashtags, punctuation, and emoji.",
            "Reject empty IDs, empty normalized text, replacement characters, malformed labels, and conflicting duplicate text labels.",
            "Keep the first occurrence of duplicate source IDs or normalized text-plus-label records; record later rows as rejected.",
            "Treat text-length IQR outliers as review flags, not automatic exclusions.",
            "Keep source IDs out of analytical features; retain only a controlled hash in the local lineage file.",
            "Parse labels into fixed-order binary theme columns; treat none as a mutually exclusive no-theme sentinel.",
        ],
    }
    return cleaned, rejected, lineage, transformations


def _stratification_key(labels: pd.Series) -> pd.Series:
    counts = labels.value_counts()
    return labels.where(
        labels.map(counts).ge(MIN_COMBINATION_COUNT_FOR_STRATIFICATION),
        "__rare_label_combination__",
    )


def assign_splits(
    cleaned: pd.DataFrame,
    *,
    random_state: int = 42,
    validation_size: float = 0.15,
    test_size: float = 0.15,
) -> pd.Series:
    """Assign deterministic train/validation/test labels without text leakage."""

    if not 0 < validation_size < 1 or not 0 < test_size < 1:
        raise ValueError("validation_size and test_size must be between zero and one")
    if validation_size + test_size >= 1:
        raise ValueError("validation_size plus test_size must be less than one")
    if len(cleaned) < 10:
        raise ValueError("At least 10 records are required for the split specification")
    if cleaned["text_clean"].duplicated().any():
        raise ValueError("Duplicate normalized text must be resolved before splitting")

    indices = cleaned.index.to_numpy()
    keys = _stratification_key(cleaned["labels_normalized"])
    train_validation, test = train_test_split(
        indices,
        test_size=test_size,
        random_state=random_state,
        stratify=keys,
    )
    validation_fraction = validation_size / (1 - test_size)
    train, validation = train_test_split(
        train_validation,
        test_size=validation_fraction,
        random_state=random_state,
        stratify=keys.loc[train_validation],
    )

    split = pd.Series("", index=cleaned.index, dtype="string")
    split.loc[train] = "train"
    split.loc[validation] = "validation"
    split.loc[test] = "test"
    if split.eq("").any() or split.size != len(indices):
        raise RuntimeError("Split assignment did not cover each record exactly once")
    return split


def build_text_preprocessor() -> Pipeline:
    return Pipeline(
        [
            (
                "tfidf",
                TfidfVectorizer(
                    lowercase=True,
                    strip_accents="unicode",
                    ngram_range=(1, 2),
                    min_df=2,
                    max_df=0.99,
                    sublinear_tf=True,
                    token_pattern=r"(?u)\b[\w'-]+\b",
                ),
            )
        ]
    )


def _write_json(path: Path, value: dict[str, Any]) -> None:
    path.write_text(
        json.dumps(value, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def _write_eda_tables(cleaned: pd.DataFrame, output_dir: Path) -> None:
    label_columns = [f"label_{label.replace('-', '_')}" for label in MODEL_LABELS]
    label_distribution = pd.DataFrame(
        {
            "label": MODEL_LABELS,
            "row_count": [int(cleaned[column].sum()) for column in label_columns],
        }
    )
    label_distribution["row_rate"] = label_distribution["row_count"] / len(cleaned)
    label_distribution.to_csv(output_dir / "label_distribution.csv", index=False)

    matrix = cleaned[label_columns].astype(int)
    matrix.columns = MODEL_LABELS
    cooccurrence = matrix.T.dot(matrix)
    cooccurrence.to_csv(output_dir / "label_cooccurrence.csv")

    split_distribution = (
        cleaned.groupby("split", sort=True)[label_columns]
        .sum()
        .T.rename_axis("label")
        .reset_index()
    )
    split_distribution.to_csv(output_dir / "split_label_distribution.csv", index=False)


def _write_charts(cleaned: pd.DataFrame, output_dir: Path) -> None:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    figures_dir = output_dir / "figures"
    figures_dir.mkdir(parents=True, exist_ok=True)

    label_columns = [f"label_{label.replace('-', '_')}" for label in MODEL_LABELS]
    counts = [int(cleaned[column].sum()) for column in label_columns]
    figure, axis = plt.subplots(figsize=(10, 5))
    axis.bar(MODEL_LABELS, counts, color="#1479b8")
    axis.set_title("Phase 2 label distribution")
    axis.set_ylabel("Rows")
    axis.tick_params(axis="x", rotation=45)
    figure.tight_layout()
    figure.savefig(figures_dir / "label_distribution.png", dpi=150)
    plt.close(figure)

    figure, axis = plt.subplots(figsize=(8, 5))
    axis.hist(cleaned["text_clean"].str.len(), bins=30, color="#ef8a25")
    axis.set_title("Phase 2 normalized text length")
    axis.set_xlabel("Characters")
    axis.set_ylabel("Rows")
    figure.tight_layout()
    figure.savefig(figures_dir / "text_length_distribution.png", dpi=150)
    plt.close(figure)


def _build_summary(
    cleaned: pd.DataFrame,
    rejected: pd.DataFrame,
    transformations: dict[str, Any],
    *,
    source_path: Path,
    source_sha256: str,
    feature_count: int,
    random_state: int,
    validation_size: float,
    test_size: float,
) -> dict[str, Any]:
    label_columns = [f"label_{label.replace('-', '_')}" for label in MODEL_LABELS]
    label_counts = {
        label: int(cleaned[column].sum())
        for label, column in zip(MODEL_LABELS, label_columns)
    }
    split_counts = {
        str(key): int(value)
        for key, value in cleaned["split"].value_counts().sort_index().items()
    }
    return {
        "phase": "2",
        "source": {
            "path": _repo_relative_path(source_path),
            "sha256": source_sha256,
        },
        "rows": {
            "input": int(transformations["input_rows"]),
            "kept": len(cleaned),
            "rejected": len(rejected),
        },
        "quality": {
            "rejection_counts": transformations["rejection_counts"],
            "text_length_outlier_rows_review_only": transformations[
                "text_length_outlier_rows_review_only"
            ],
            "duplicate_normalized_text_rows": int(cleaned["text_clean"].duplicated().sum()),
        },
        "text": {
            "minimum_characters": int(cleaned["text_clean"].str.len().min()),
            "median_characters": float(cleaned["text_clean"].str.len().median()),
            "mean_characters": float(cleaned["text_clean"].str.len().mean()),
            "maximum_characters": int(cleaned["text_clean"].str.len().max()),
        },
        "labels": {
            "model_labels": list(MODEL_LABELS),
            "none_sentinel_rows": int(cleaned["label_none"].sum()),
            "atomic_counts": label_counts,
        },
        "split": {
            "random_state": random_state,
            "validation_fraction": validation_size,
            "test_fraction": test_size,
            "counts": split_counts,
            "temporal_split": False,
            "temporal_split_reason": "No source timestamp field is available.",
            "stratification": (
                "Exact normalized label combinations occurring at least five times; "
                "rarer combinations grouped into a deterministic rare stratum."
            ),
        },
        "preprocessing": {
            "pipeline_artifact": "text_preprocessing.joblib",
            "fit_scope": "train split only",
            "tfidf_feature_count": feature_count,
            "lowercase": True,
            "unicode_normalization": "NFKC before vectorization",
            "ngram_range": [1, 2],
            "min_df": 2,
            "max_df": 0.99,
        },
        "limitations": [
            "Source provenance, license, consent, collection period, and language remain unconfirmed.",
            "Text normalization does not establish language quality or remove personal information.",
            "URLs, mentions, hashtags, and emoji are preserved pending Phase 3 ablation and privacy review.",
            "No model has been trained and no predictive performance is claimed.",
        ],
    }


def run_phase2(
    dataset_path: str | Path = DEFAULT_DATASET,
    output_dir: str | Path = DEFAULT_OUTPUT_DIR,
    *,
    random_state: int = 42,
) -> dict[str, Any]:
    """Run Phase 2 and write all reproducible local artifacts."""

    source_path = Path(dataset_path).expanduser()
    if not source_path.is_file():
        raise FileNotFoundError(f"Dataset file does not exist: {source_path}")
    output_path = Path(output_dir).expanduser()
    output_path.mkdir(parents=True, exist_ok=True)

    source_sha256 = _file_sha256(source_path)
    frame = pd.read_csv(source_path, dtype="string", keep_default_na=False)
    cleaned, rejected, lineage, transformations = clean_dataset(
        frame,
        source_sha256=source_sha256,
    )
    validation_size = 0.15
    test_size = 0.15
    cleaned["split"] = assign_splits(
        cleaned,
        random_state=random_state,
        validation_size=validation_size,
        test_size=test_size,
    ).to_numpy()

    train_text = cleaned.loc[cleaned["split"].eq("train"), "text_clean"]
    preprocessor = build_text_preprocessor()
    preprocessor.fit(train_text.tolist())
    feature_count = len(preprocessor.named_steps["tfidf"].vocabulary_)

    cleaned.to_csv(output_path / "cleaned_dataset.csv", index=False)
    rejected.to_csv(output_path / "rejected_records.csv", index=False)
    lineage.to_csv(output_path / "lineage.csv", index=False)
    _write_json(output_path / "transformation_log.json", transformations)
    _write_json(
        output_path / "label_schema.json",
        {
            "all_observed_labels": list(LABEL_ORDER),
            "model_labels": list(MODEL_LABELS),
            "none_sentinel": "A row with only none has all model theme columns set to zero.",
        },
    )
    _write_eda_tables(cleaned, output_path)
    _write_charts(cleaned, output_path)
    joblib.dump(preprocessor, output_path / "text_preprocessing.joblib")

    summary = _build_summary(
        cleaned,
        rejected,
        transformations,
        source_path=source_path,
        source_sha256=source_sha256,
        feature_count=feature_count,
        random_state=random_state,
        validation_size=validation_size,
        test_size=test_size,
    )
    _write_json(output_path / "phase2_summary.json", summary)
    return summary


def main(argv: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Run the reproducible VaxInfo Phase 2 data-preparation workflow."
    )
    parser.add_argument("dataset", nargs="?", type=Path, default=DEFAULT_DATASET)
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_OUTPUT_DIR)
    parser.add_argument("--random-state", type=int, default=42)
    args = parser.parse_args(argv)
    summary = run_phase2(
        args.dataset,
        args.output_dir,
        random_state=args.random_state,
    )
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
