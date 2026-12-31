# VaxInfo routing v2

Run from the repository root in PowerShell using the project virtual environment. The evaluated model is in models/vaxinfo/vaccine_identification_pipeline.joblib. The medical retriever and topic classifier are separate pre-existing artifacts. The v2 scores apply only to vaccine block routing.

## Reproduce in staging

    .venv/Scripts/python tools/import_clean_claims.py "D:\PROGRAMMING\INTERN PROJECT\SOFTWARE DEVELOPMENT\OTHER DETAILS\DATA COLLECTED\DATASET\Vaxinfo Data Cleaning"
    .venv/Scripts/python tools/validate_router.py work/clean_stage/05_ML_DATASETS/vaccine_identification.csv work/vax_run

The importer matches phase12final/claim_review.jsonl against Previous/02_CLEANED_DATA/vaccine_claims.csv by claim ID, row and normalized text. Keep the cleaning run frozen. Compare the SHA-256 and results with models/vaxinfo/validation.json. The staged files are restricted. Rebuild the HTML from the installed validation JSON with tools/router_report.py only for the documented run. Its narrative and comparison values describe this version.

The deployed file stores vectorizer, classifier and training means. Load only trusted local artifacts. Restart the API after artifact replacement to invalidate in-memory caches. The pre-change copy is work/vax_backup_20261222101018/dataset and the corresponding models are in its sibling models directory.

## Assistant

NVIDIA, OpenAI, Gemini, Groq and OpenRouter are selected through LLM_PROVIDER_ORDER and the corresponding API keys. Test mode disables external traffic. The provider chain allocates the remaining LLM_TOTAL_TIMEOUT_SECONDS across remaining providers and skips missing keys. A time limit releases the caller but cannot retract a request. Busy workers can exhaust the shared pool. Review data-sharing permissions, provider retention and costs before enabling public use. Simple contact-pattern filtering cannot guarantee de-identification. API secrets belong only on the server.

Scope matching uses bilingual terms and aliases. It can miss follow-ups or admit unrelated questions containing vaccine terms. FAQ and emergency paths precede provider calls. Retrieved records may be only loosely related. The LLM is instructed to stay within evidence, but factual support is not independently verified. The existing review queue is post-generation, not a pre-publication clinical approval gate. Do not use as autonomous medical advice.

## Validation

    .venv/Scripts/python -m pytest -p no:cacheprovider tests/test_vaxinfo_examples.py tests/test_router_v2.py tests/test_llm_providers.py tests/test_vaxinfo_qa.py tests/test_question_routing.py -q

See reports/VaxInfo-validation.html for the model card, comparison, calibration, limitations and explanation rules. Revalidate on independent bilingual questions with clinician-reviewed answers before any clinical deployment.
