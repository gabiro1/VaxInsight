# Phase 5 Backend And API Development

**Assessment date:** 2026-11-17  
**Status:** Authenticated analytical API implemented; production release remains governed  
**Plan reference:** `docs/Job Description/Jovial Job Desc.pdf`, Phase 5 (Days 33-40)

## 1. Scope

Phase 5 exposes the approved Phase 3 model and Phase 4 explanations through the
existing FastAPI authentication boundary. It does not add a mobile client, an
LLM, a new model, or a medical-answer workflow.

The model and explanation artifacts are loaded at API startup when the complete
artifact set is available. If artifacts are missing, corrupt, or incompatible,
the API starts without fabricating results and protected analysis routes return
a generic `503 Analysis service is temporarily unavailable` response.

## 2. API Endpoints

All analysis endpoints require a valid active JWT and the dedicated analysis
permissions. `CHW` and `reviewer` accounts receive the permissions. Community
members and administrators do not receive research-analysis access by default.

| Endpoint | Permission | Purpose |
|---|---|---|
| `GET /api/v1/analysis/dataset-summary` | `analysis.read` | Aggregate record count, split counts, label counts, source hash, and limitations |
| `GET /api/v1/analysis/model` | `analysis.read` | Model version, selected model, validation/test metrics, explanation method, and limits |
| `GET /api/v1/analysis/explanations/global?top_k=10` | `analysis.read` | Precomputed global SHAP feature summaries |
| `POST /api/v1/analysis/predict` | `analysis.request` | Predict annotation themes for bounded submitted text |
| `POST /api/v1/analysis/explanations/local` | `analysis.request` | Generate local SHAP contributions for bounded submitted text |

The prediction and local-explanation request body is:

```json
{
  "text": "A vaccine-related text example",
  "top_k": 10
}
```

`top_k` is only used for explanations. Input text is required, limited to 5,000
characters, rejects unsupported control characters, and forbids unknown request
fields.

## 3. Response And Safety Contract

- Predictions return the model version, 11 label outputs, model score
  probabilities, decision log-odds, limitations, and responsible-use wording.
- Score probabilities are explicitly marked as **not calibrated confidence**.
- Local explanations return SHAP values in log-odds space, feature tokens,
  contribution direction, additivity error, and the responsible-use boundary.
- Global explanations return mean absolute and signed SHAP summaries from the
  Phase 4 held-out sample.
- Dataset responses return aggregates only. They do not return raw rows, source
  IDs, source paths, raw text, or lineage hashes.
- Request validation errors are sanitized by the existing global handler and do
  not echo submitted text.
- Model/SHAP failures return a generic 503 without exposing artifact paths,
  stack traces, feature text, or library errors.

## 4. Authorization And Abuse Controls

Phase 5 activates `analysis.request` and `analysis.read` in the static permission
catalogue. The existing server-side JWT and account-status checks remain the
source of authorization truth. Client-supplied roles are ignored.

Prediction and local explanation requests use the PostgreSQL-backed account
rate-limit scope `analysis_request`, defaulting to 10 requests per configured
window. Raw text is not included in rate-limit keys, logs, or audit metadata.

Administrator account-management permission does not imply access to dataset,
model, source-ID, or explanation artifacts. Dataset/model administration remains
outside this phase.

## 5. Artifact Configuration

The backend settings support deployment-specific paths:

- `ANALYSIS_MODEL_PATH`
- `ANALYSIS_PHASE2_DATASET_PATH`
- `ANALYSIS_PHASE2_SUMMARY_PATH`
- `ANALYSIS_PHASE3_SUMMARY_PATH`
- `ANALYSIS_PHASE4_GLOBAL_PATH`
- `ANALYSIS_PHASE4_SUMMARY_PATH`
- `ANALYSIS_BACKGROUND_ROWS`
- `ANALYSIS_MAX_TEXT_LENGTH`
- `ANALYSIS_TOP_K_MAX`

Raw data and generated model artifacts are ignored by Git. A deployment package
must provide the approved artifacts through a controlled, access-restricted
release process and must preserve the recorded source hash. The API must not
download arbitrary model paths supplied by a request.

## 6. Verification

The Phase 5 tests cover:

- Authenticated CHW access to all analysis contracts.
- Permission denial for community members.
- Request validation for extra fields and control characters.
- Sanitized 503 behavior when the analysis service is unavailable.
- OpenAPI paths, tags, request models, response models, JWT security, and status
  documentation.
- Real artifact loading, prediction, dataset summary, and local SHAP generation
  against the Phase 3/4 package.

## 7. Phase 5 Acceptance Checklist

- [x] FastAPI routes expose dataset summary, prediction, global explanation,
  local explanation, and model information.
- [x] Approved model artifacts load during service startup when available.
- [x] Inputs and outputs use explicit Pydantic schemas.
- [x] Authentication, role permissions, rate limiting, and controlled errors are
  enforced.
- [x] Raw IDs and raw dataset records are excluded from API responses.
- [x] OpenAPI request/response contracts are documented and tested.
- [x] Missing artifact behavior is an explicit unavailable state.
- [ ] Supervisor, privacy, public-health, and language reviewers approve the
  operational exposure of model outputs and feature tokens.

## 8. Gate To Phase 6

Phase 6 can connect the mobile application to these stable contracts after the
authorized user population, feature-token wording, online/offline behavior,
and responsible-use presentation are approved. The mobile client must preserve
the distinction between model association, verified public-health information,
and qualified human review.
