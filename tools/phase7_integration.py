"""Run a local Phase 7 ML/XAI integration and timing smoke test."""

from __future__ import annotations

import json
import statistics
import sys
import time
from collections.abc import Callable
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(PROJECT_ROOT / "backend"))

from app.services.analysis import AnalysisService

INTEGRATION_TEXT = (
    "The vaccine claim should be reviewed against reliable evidence before it is "
    "shared with the community."
)


def timed_call(function: Callable[[], object], repetitions: int = 3) -> dict[str, float]:
    measurements = []
    for _ in range(repetitions):
        started = time.perf_counter()
        function()
        measurements.append((time.perf_counter() - started) * 1000)
    return {
        "min_ms": round(min(measurements), 2),
        "median_ms": round(statistics.median(measurements), 2),
        "max_ms": round(max(measurements), 2),
    }


def main() -> int:
    service = AnalysisService()
    started = time.perf_counter()
    if not service.load():
        print(json.dumps({"status": "unavailable"}, indent=2))
        return 1
    load_ms = (time.perf_counter() - started) * 1000

    prediction = service.prediction(INTEGRATION_TEXT)
    global_explanation = service.global_explanation(5)
    cold_service = AnalysisService()
    cold_service.load()
    cold_started = time.perf_counter()
    local_explanation = cold_service.local_explanation(INTEGRATION_TEXT, 3)
    local_cold_ms = (time.perf_counter() - cold_started) * 1000

    report = {
        "status": "passed",
        "artifact_load_ms": round(load_ms, 2),
        "prediction": timed_call(lambda: service.prediction(INTEGRATION_TEXT)),
        "global_explanation": timed_call(lambda: service.global_explanation(5)),
        "local_explanation_cold_ms": round(local_cold_ms, 2),
        "local_explanation_warm": timed_call(
            lambda: service.local_explanation(INTEGRATION_TEXT, 3)
        ),
        "model_version": prediction["model_version"],
        "record_count": service.dataset_summary()["record_count"],
        "global_feature_count": global_explanation["feature_count"],
        "local_label_count": len(local_explanation["explanations"]),
        "max_local_additivity_error": max(
            item["additivity_error"] for item in local_explanation["explanations"]
        ),
        "raw_text_in_prediction": "text" in prediction,
        "raw_text_in_local_explanation": "text" in local_explanation,
    }
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
