# Phase 7 System Integration And Testing

**Assessment date:** 2026-11-17  
**Status:** API/mobile integration verified; physical-device validation pending  
**Stack:** FastAPI, Phase 2-4 local artifacts, React Native/Expo Android bundle

## 1. Scope

Phase 7 verifies the complete analytical path:

`authorized mobile contract -> FastAPI route -> Phase 3 model -> Phase 4 SHAP -> sanitized mobile response`

The tests use the real local model, processed dataset, and SHAP artifacts. Fake
services remain in the Phase 5 route-contract tests for fast schema coverage; the
tests documented here use `AnalysisService` itself.

## 2. Integration Coverage

| Area | Verification |
|---|---|
| Prediction parity | API prediction response equals direct `AnalysisService.prediction()` output for the same bounded text |
| Local explanation parity | API SHAP response equals direct `AnalysisService.local_explanation()` output; all 11 labels are returned and additivity remains below `1e-8` |
| Dataset/model/global reads | Real artifact metadata is returned with model version `phase3-v1`, 9,921 records, and 37,561 global features |
| Input validation | Blank text, control characters, extra fields, and `top_k > 20` return HTTP 422 before model execution |
| Authentication | Missing bearer token returns HTTP 401 |
| Authorization | Community member access returns HTTP 403 before model execution; CHW access succeeds |
| Artifact failure | Missing artifact package returns generic HTTP 503 without paths or stack traces |
| Sensitive data boundary | Prediction/local responses do not echo submitted text or source paths; mobile analysis screens do not log submitted text |
| Mobile contract parity | Client paths, bearer headers, request bodies, timeout, result fields, error states, and confidence wording match the backend contract |
| Build integration | Android Expo export completed successfully through Metro bundling |

## 3. Performance Smoke Results

Measured with `python tools/phase7_integration.py` on the local artifact package:

| Operation | Result |
|---|---:|
| Artifact load | 196.39 ms |
| Prediction | 17.47-18.42 ms; median 18.17 ms |
| Global explanation read | 0.01-0.03 ms; median 0.01 ms |
| Local explanation, cold SHAP explainer | 1,139.01 ms |
| Local explanation, warm SHAP explainer | 985.21-1,131.14 ms; median 1,106.71 ms |
| Maximum local additivity error | `4.44e-16` |

The local explanation path is the expected expensive operation. It remains below
the existing 60-second mobile request timeout by a wide margin in this prototype
environment, but production latency should be measured against the deployed
compute size and concurrent users.

## 4. Verification Commands

- `python -m pytest tests/test_analysis_integration.py -q` -> `7 passed`
- `python -m pytest -q` -> `317 passed`
- `python tools/phase7_integration.py` -> `status: passed`
- `npm test` from `mobile/` -> `50 passed`
- `npx expo export --platform android --output-dir <temporary-directory>` -> Android bundle passed
- `ruff check backend/app tests/test_analysis_integration.py tests/test_analysis_api.py` -> passed

## 5. Defect Log

No integration defects were found in the exercised API/artifact/mobile contract
paths. Phase 7 added the missing real-artifact integration suite and repeatable
timing smoke script rather than changing model or API behavior.

## 6. Open Validation Gaps

- No Android SDK, `adb`, or emulator is installed in this environment. Touch
  behavior, screen-reader focus, keyboard resizing, safe-area rendering, and
  real offline transitions require a physical Android device or emulator.
- The deployed Render API was not called from a device. TLS, production latency,
  token refresh over the network, and server concurrency remain deployment tests.
- The project does not currently install `react-dom` and `react-native-web`, so
  web export is not a supported Phase 7 target.
- Governance approval for dataset provenance, privacy, language, feature-token
  wording, and public-health use remains required before production exposure.

## 7. Gate To Phase 8

Phase 8 can package the release candidate after an Android device/emulator pass
records screenshots or test evidence for the analysis flow and the deployment
environment supplies the approved artifacts. The final package must retain the
distinction between model association, verified public-health information, and
qualified human review.
