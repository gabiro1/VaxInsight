"""Train the local models used by the authoritative VaxInfo question flow.

This is intentionally small and reproducible.  It trains vaccine identification
from the cleaned questionnaire blocks, topic routing from the source-backed
medical knowledge records, and a TF-IDF retriever for evidence selection.  The
participant text is not used as medical evidence.
"""

from __future__ import annotations

import argparse
import sys
import subprocess
import csv
import json
from pathlib import Path
from typing import Any

import joblib
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

PROJECT_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_DATASET_ROOT = PROJECT_ROOT / "data/authoritative/VaxInfo_Dataset"
DEFAULT_MODEL_DIR = PROJECT_ROOT / "models/vaxinfo"


def _read_medical_records(root: Path) -> list[dict[str, str]]:
    records: list[dict[str, str]] = []
    medical_dir = root / "03_MEDICAL_KNOWLEDGE"
    for path in sorted(medical_dir.glob("*.csv")):
        if path.name in {"medical_sources.csv", "medical_research_sources.csv", "medical_research_index.csv"}:
            continue
        with path.open(encoding="utf-8-sig", newline="") as handle:
            for row in csv.DictReader(handle):
                detail = str(row.get("Research_detail", "")).strip()
                if not detail:
                    continue
                records.append(
                    {
                        "topic": str(row.get("Topic", "")).strip(),
                        "vaccine": str(row.get("Vaccine_or_context", "")).strip(),
                        "detail": detail,
                        "note": str(row.get("Practical_note", "")).strip(),
                        "source": str(row.get("Source_URLs", "")).strip(),
                    }
                )
    return records


def _pipeline() -> Pipeline:
    return Pipeline(
        [
            ("text_preprocessor", TfidfVectorizer(ngram_range=(1, 2), min_df=1, sublinear_tf=True)),
            ("classifier", LogisticRegression(max_iter=2000, class_weight="balanced")),
        ]
    )


def train_classifier(frame: pd.DataFrame, text_column: str, label_column: str) -> tuple[Pipeline, dict[str, Any]]:
    frame = frame[[text_column, label_column]].copy()
    frame[text_column] = frame[text_column].fillna("").astype(str).str.strip()
    frame[label_column] = frame[label_column].fillna("").astype(str).str.strip()
    frame = frame[(frame[text_column] != "") & (frame[label_column] != "")].drop_duplicates()
    class_count = int(frame[label_column].nunique())
    test_size = max(0.2, class_count / len(frame) + 0.01)
    train, test = train_test_split(frame, test_size=test_size, random_state=42, stratify=frame[label_column])
    model = _pipeline()
    model.fit(train[text_column], train[label_column])
    predictions = model.predict(test[text_column])
    warning = (
        "Questionnaire vaccine labels are block-derived and should be validated before clinical use."
        if label_column == "Vaccine label"
        else "Topic labels come from the source-backed medical knowledge index and are routing labels, not clinical diagnoses."
    )
    metrics = {
        "rows": int(len(frame)),
        "train_rows": int(len(train)),
        "test_rows": int(len(test)),
        "classes": sorted(frame[label_column].unique().tolist()),
        "accuracy": float(accuracy_score(test[label_column], predictions)),
        "macro_f1": float(f1_score(test[label_column], predictions, average="macro")),
        "warning": warning,
    }
    return model, metrics


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dataset-root", type=Path, default=DEFAULT_DATASET_ROOT)
    parser.add_argument("--model-dir", type=Path, default=DEFAULT_MODEL_DIR)
    args = parser.parse_args()
    args.model_dir.mkdir(parents=True, exist_ok=True)

    subprocess.run([sys.executable, str(Path(__file__).with_name("validate_router.py")),
                    str(args.dataset_root / "05_ML_DATASETS/vaccine_identification.csv"),
                    str(args.model_dir)], check=True)
    vaccine_metrics = json.loads((args.model_dir / "validation.json").read_text(encoding="utf8"))

    records = _read_medical_records(args.dataset_root)
    medical = pd.DataFrame(records)
    medical["search_text"] = medical[["topic", "vaccine", "detail", "note"]].fillna("").agg(" ".join, axis=1)
    topic_model, topic_metrics = train_classifier(medical, "search_text", "topic")
    joblib.dump(topic_model, args.model_dir / "topic_routing_pipeline.joblib")

    retriever = TfidfVectorizer(ngram_range=(1, 2), min_df=1, sublinear_tf=True)
    matrix = retriever.fit_transform(medical["search_text"].tolist())
    joblib.dump(
        {"vectorizer": retriever, "matrix": matrix, "records": records, "version": "vaxinfo-qa-tfidf-v1"},
        args.model_dir / "qa_retriever.joblib",
    )

    manifest = {
        "model_version": "vaxinfo-qa-v2",
        "dataset_root": str(args.dataset_root),
        "medical_records": len(records),
        "vaccine_identification": vaccine_metrics,
        "topic_routing": topic_metrics,
        "retriever": {"rows": len(records), "vectorizer": "tfidf-unigram-bigram"},
        "responsible_use": "The models route questions and retrieve approved context. They do not diagnose, prescribe, or verify participant claims as medical truth.",
    }
    (args.model_dir / "model_manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(manifest, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
