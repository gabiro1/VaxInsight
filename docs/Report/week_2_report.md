# VaxInfo Week 2 Progress Report

**Reporting period:** Monday, November 9, 2026 through Thursday, November 12, 2026 (current snapshot)
**Report date:** November 12, 2026
**Project title:** A Mobile Application Based on Explainable Artificial Intelligence for Intelligent Health Communication on Vaccine-Related Narratives

## Reporting Scope

This report covers work completed or present in the repository from Monday, November 9, 2026 through the current working-tree snapshot on Thursday, November 12, 2026. Earlier project capabilities are mentioned only as the baseline that this week's work extended.

## 1. Executive Summary

During the second week, VaxInfo progressed from a tested backend foundation to a more complete role-aware mobile application. The main work focused on completing the mobile workflows for Community Health Workers (CHWs) and Health Experts, aligning the mobile screens with the existing FastAPI permissions and API contracts, adding localized and role-specific user experiences, and preparing the backend and mobile client for hosted deployment.

The Health Expert mobile workflow now supports assigned-work review, status transitions, evidence-backed submissions, escalation, review history, professional question responses, and role-specific navigation. The CHW workflow now provides an owner-scoped dashboard, narrative management, vaccine questions, published vaccine-content access, and account controls. These workflows continue to use the backend as the authorization boundary.

The backend was also prepared for Render deployment. It now supports hosted PostgreSQL connection URLs while retaining the local `DB_*` configuration, and the mobile application has a hosted API default plus EAS APK build configuration.

Machine learning, explainable-AI output, real dataset analysis, approved public-health content, and a signed Android release remain incomplete or dependent on external approval. The application deliberately does not fabricate medical answers or research results.

## 2. Objectives For Week 2

- Complete the mobile experience for the CHW role.
- Complete the mobile experience for the Health Expert review role.
- Preserve owner-scoped data access and server-side authorization.
- Add clear loading, empty, error, retry, timeout, conflict, and unavailable states.
- Improve English and Kinyarwanda product coverage.
- Verify the mobile bundle and backend integration.
- Prepare the backend and mobile client for hosted deployment and Android APK generation.
- Document implemented capabilities, limitations, risks, and next steps.

## 3. Work Completed

### 3.1 Health Expert Mobile Workflow

The backend role remains `reviewer`; the mobile interface presents this role as **Health Expert** in English and **Inzobere mu buzima** in Kinyarwanda. No new `health_expert` role or permission was created.

#### Navigation and access control

- Added a Health Expert-specific five-tab authenticated navigation layout.
- The Health Expert tabs are Home, Assignments, Questions awaiting response, Resources, and Profile.
- Kept the shared four-tab layout for other supported roles.
- Kept review and professional-question workflows inside the authenticated navigation shell.
- Guarded the owner-scoped narrative list so Health Experts remain assignment-scoped.
- Kept backend authorization authoritative for assignment visibility, narrative content, status changes, review submission, evidence, and history.
- Prevented Health Experts from assigning or reassigning work, browsing unassigned narratives, accessing administrator audit data, or viewing owner-only narrative history.

#### Health Expert Home

- Retained the existing Health Expert workspace hero and role presentation.
- Loaded all pages of the existing `GET /api/v1/reviews/assignments` contract using a bounded page size.
- Added assignment-backed workload counts for assigned, pending, in-progress, completed, and escalated work.
- Added recent activity using the available assignment `updated_at` values.
- Linked dashboard activity to the assigned review workspace.
- Added refresh, loading, unauthorized, stale-resource, timeout, and API failure handling.
- Did not invent a global dashboard summary endpoint or claim aggregate activity that the backend does not provide.

#### Assignment queue

- Refreshes the queue when it receives focus.
- Supports pull-to-refresh.
- Exposes backend pagination through page progress and a Load more action.
- Displays review status, assignment date, updated date, narrative content, and assignment details.
- Supports explicit empty, loading, retry, unauthorized, stale-resource, and API failure states.

#### Review workspace

- Preserved the existing start-review action.
- Preserved review outcome selection using the backend enum:
  - `needs_further_review`
  - `evidence_supports_claim`
  - `evidence_does_not_support_claim`
  - `insufficient_evidence`
- Added or retained local validation for review fields.
- Added explicit confirmation before review submission.
- Added success notices after starting a review, submitting a review, or escalating an assignment.
- Added required escalation reasons and explicit escalation confirmation.
- Retained backend `409` conflict handling and refresh/recovery messaging.
- Kept notes and evidence submission connected to the existing API contract.
- Did not add draft saving because the backend has no draft operation.

#### Evidence and review history

- Displays immutable review history for the active assigned Health Expert.
- Displays available review outcomes, notes, timestamps, and evidence metadata.
- Added a safe external source-link action only for returned HTTP(S) URLs.
- Checks `Linking.canOpenURL` before opening an external evidence source.
- Does not provide evidence editing or deletion because the backend has no such operation and submitted evidence is immutable.

#### Resources and profile

- Kept published vaccine content connected to the existing source-backed API.
- Added procedural review-workflow guidance based only on the existing lifecycle.
- Added an honest unavailable state for support-contact information because no approved support endpoint or contact content exists.
- Added static About VaxInfo information using existing product positioning.
- Reused the shared account workflow for profile updates, password changes, email verification, logout, account deletion, and appearance settings.
- Did not add unsupported clinical guidance, automated medical recommendations, or notifications.

### 3.2 Community Health Worker Mobile Workflow

#### CHW dashboard and navigation

- Added a role-specific CHW Home experience.
- Loaded the authenticated account through `GET /api/v1/auth/me`.
- Loaded personal metrics through `GET /api/v1/dashboard/summary`.
- Displayed actual owner-scoped submitted, under-review, and reviewed counts.
- Displayed recent owned narratives without exposing other users' records.
- Added loading, empty, refresh, retry, timeout, and API error states.
- Added CHW navigation for Home, My Narratives, Resources, and Profile/Account.
- Kept Health Expert and administrator screens unavailable to CHWs.

#### CHW narrative workflow

- Added or completed the owner-scoped narrative list.
- Added narrative creation through `POST /api/v1/narratives`.
- Added narrative updates through `PATCH /api/v1/narratives/{narrative_id}`.
- Added narrative detail and immutable owner-visible revision history.
- Displays status-only review metadata where permitted.
- Prevents edits while a narrative has an active review assignment, avoiding review of a changed record.
- Preserves entered form content after recoverable submission failures.
- Does not expose Health Expert notes, outcomes, evidence, or internal review history to CHWs.

#### CHW question and information workflow

- Added CHW entry points for creating and viewing owned vaccine questions.
- Connected question list, composer, and detail screens to the existing question API.
- Added localized validation, rate-limit handling, loading, empty, error, and unavailable-analysis states.
- Displays published professional responses where available.
- Added access to published source-attributed vaccine information.
- Displays source, authority, publication date, summary, details, and original source links where returned by the API.
- Keeps learning resources honest when no approved educational content is available.
- Does not display a fabricated AI answer when the analysis provider is unavailable.

#### CHW account and preferences

- Preserved profile fields and role/status display.
- Preserved password change, email-verification resend, logout, and confirmed account deletion.
- Preserved language preference support.
- Preserved light, dark, and system appearance preferences.
- Ensured email changes enter an explicit verification flow after the old session is invalidated.

### 3.3 Backend and API Alignment

The mobile work was implemented against the existing backend contracts rather than by bypassing authorization in the client.

- Kept `reviewer` as the backend role while presenting the user-facing Health Expert label.
- Kept assignment content scoped to the active assigned reviewer.
- Kept assignment-manager responses limited to assignment metadata and review history where narrative content is not authorized.
- Kept owner narrative queries scoped by the authenticated account ID.
- Kept CHW permissions limited to own narratives, own questions, published vaccine content, and the unavailable analysis boundary.
- Preserved server-side permission checks for narrative review, assignment access, question review, administrator operations, and account management.
- Added or retained owner-safe dashboard response metadata without exposing confidential review details.
- Preserved the active-review edit lock and controlled lifecycle conflicts.
- Updated OpenAPI documentation tests for the supported workflow contracts.
- Confirmed that these workflow changes did not require a new database migration for owner-safe response metadata.

### 3.4 Localization, Visual System, and Mobile Quality

- Expanded English and Kinyarwanda copy for role labels, resources, articles, narrative statuses, validation, timeout handling, and CHW/Health Expert workspace content.
- Kept the mobile theme based on `mobile/src/theme/tokens.js`.
- Preserved warm light and dark backgrounds, orange accents, semantic text/button colors, rounded cards, shadows, DM Sans body text, and Space Grotesk headings.
- Kept `userInterfaceStyle` set to `automatic` while retaining persisted manual light, dark, and system preferences.
- Added or retained shared UI primitives such as `AppText`, `PrimaryButton`, `SecondaryButton`, `StatusPill`, `FullScreenLoader`, `EmptyState`, `ErrorState`, `InlineNotice`, `LanguageSelector`, and `BrandMark`.
- Added the Health Expert visual asset and recorded asset attribution.
- Kept the welcome photography attribution and documented the need for approved/licensed production artwork.

### 3.5 Backend Hosting Preparation

- Added a focused `backend/requirements.txt` for the Render web service.
- Added the backend Python runtime declaration at `backend/.python-version` using Python `3.13.3`.
- Added `DATABASE_URL` configuration for hosted PostgreSQL providers such as Neon or Render PostgreSQL.
- Kept the existing `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` fallback for local development.
- Converted a plain `postgresql://` hosted URL to the `postgresql+psycopg` SQLAlchemy driver when required.
- Preserved URL query parameters such as provider-supplied SSL settings.
- Added the default SSL mode only when the hosted URL does not already specify `sslmode`.
- Kept SQLAlchemy parameter hiding and connection pre-ping enabled.
- Preserved production validation requiring secure database configuration, secure email configuration, rate limiting, and a sufficiently long secret key.

### 3.6 Mobile Hosting and Android APK Preparation

- Changed the mobile default API base URL from the Android emulator address to the hosted Render API:
  `https://vaxinsight-api.onrender.com/api/v1`.
- Kept `EXPO_PUBLIC_API_URL` available as an override for local development, emulators, and other environments.
- Added a mobile `npm test` script for the Node contract tests.
- Added Android application ID `com.VaxInfo.mobile`.
- Set the mobile version to `1.0.0` and Android version code to `1`.
- Set Android permissions to an explicit empty list because the current app does not require additional permissions.
- Added splash and adaptive-icon background configuration using `#F3EEE3`.
- Added the EAS project ID to the Expo configuration.
- Added `mobile/eas.json` with preview and production APK profiles.
- Configured both APK profiles to inject the hosted Render API URL.
- Added `docs/android-apk-deployment.md` with build, installation, GitHub Release, security, and manual approval instructions.
- Documented that EAS is the supported native build path because the repository does not contain a generated `android/` directory.
- Documented that signing credentials, keystores, access tokens, database URLs, and other secrets must not be committed.
- Documented that an approved square launcher icon is still required before public distribution.

This work prepares the project for an APK build; it does not claim that an EAS build, signed APK installation, or Google Play release has already been completed.

## 4. Documentation Added or Updated

The following documentation was created or updated during this work:

- `docs/week_2_report.md` - this second-week progress report.
- `docs/android-apk-deployment.md` - Android APK and EAS deployment guide.
- `docs/VaxInfo_progress_and_structure.md` - project progress and structure summary.
- `docs/research/phase_2_3_implementation_report.md` - application, mobile, ML/XAI boundary, and evaluation status.
- `docs/mobile/implementation_plan.md` - mobile implementation status and remaining work.
- `docs/mobile/role_navigation_matrix.md` - role-to-screen and API navigation coverage.
- `docs/mobile/screen_inventory.md` - mobile screen and state inventory.
- `docs/mobile/state_coverage_matrix.md` - mobile state coverage.
- `docs/permission_management.md` - permission boundaries and security verification.
- `docs/requirements/requirements_specification.md` - requirement status and evidence.
- `docs/requirements/requirements_traceability_matrix.md` - requirement traceability updates.
- `docs/completed_features.md` - implemented backend and workflow features.
- `reports/chw-mobile-screen-implementation.md` - CHW implementation details and verification.
- `reports/chw-role-completeness-audit.md` - CHW capability and policy audit.
- `reports/reviewer-mobile-screen-implementation.md` - Health Expert implementation details and verification.
- `reports/reviewer-mobile-screen-audit.md` - Health Expert capability audit and backend gaps.

## 5. Verification Completed

The repository documentation records the following verification results for this work:

| Check                                                                         | Result                                                              |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Full backend test suite, `python -m pytest -q`                                | 268 passed                                                          |
| Focused backend/API isolation tests                                           | 28 passed                                                           |
| Backend Ruff checks, `python -m ruff check backend tests`                     | Passed                                                              |
| Mobile CHW and theme contract tests                                           | 9 passed                                                            |
| Full mobile Node contract tests, `node --test tests/*.test.cjs` from `mobile` | 15 passed                                                           |
| Android Expo export, `npx expo export --platform android`                     | Passed                                                              |
| Alembic migration check, `python -m alembic check`                            | Passed; no pending migration work for the documented mobile changes |
| OpenAPI documentation coverage                                                | Updated and tested                                                  |
| Expo Doctor check                                                             | 20/20 checks passed in the documented workflow verification         |
| Git whitespace check                                                          | Passed; Git reported existing line-ending warnings only             |

The mobile test suite currently provides contract and preference coverage. Component rendering, navigation rendering, mocked API integration, accessibility, and real-device flow tests remain future work because the repository has not yet adopted a React Native test harness.

## 6. Work That Is Not Yet Complete

The following items must not be described as completed:

- The authoritative Phase 1 dataset has not been received and assessed.
- The final ML task, labels, features, model, and evaluation protocol are not approved.
- No real ML inference provider is configured.
- No SHAP or LIME explanation output is implemented.
- No confidence score or medical recommendation is generated.
- No approved public-health content package or source allow-list is seeded.
- Formal supervisor, privacy, ethics, data-custodian, and Health Expert qualification decisions remain open.
- Participant provenance, consent, withdrawal, retention, and collection context are not implemented.
- Owner-visible review feedback, correction, and clarification workflows are not implemented.
- Health Expert search, sorting, and server-side status filters are unavailable because the backend query supports pagination only.
- Aggregate Health Expert activity requires a backend summary contract.
- Health Expert access to narrative revision history remains intentionally unavailable because the current route is owner-scoped.
- Evidence editing remains unavailable because submitted evidence is immutable.
- Notifications, notification preferences, and approved support contact content are not implemented.
- A signed APK has not yet been built, installed, or released.
- Google Play publication has not been performed.
- An approved production launcher icon is still required.

## 7. Risks and Boundaries Preserved

- Mobile navigation is a discoverability layer only; backend authentication and permissions remain authoritative.
- Cross-user narrative access continues to fail safely without revealing ownership.
- Health Experts see only active assignments belonging to them.
- CHWs do not receive reviewer, assignment-manager, administrator, audit, or participant-data permissions.
- Administrator access to management functions does not automatically grant unrestricted research-narrative access.
- Review notes, evidence, and internal review history are not exposed to narrative owners.
- The application shows an unavailable analysis state instead of inventing an AI answer.
- No raw passwords, tokens, token hashes, database credentials, signing keys, or production secrets are included in the deployment configuration.
- Hosted Render services may sleep on a free plan, so the first request after inactivity may be slower.
- The current mobile application uses an externally hosted welcome photograph and requires approved/licensed production artwork before public release.

## 8. Week 2 Outcome

Week 2 delivered a functional role-aware mobile baseline for CHWs and Health Experts, connected it to the existing secure backend contracts, documented the remaining product and research boundaries, and prepared both services for hosted deployment. The project is ready for controlled hosted testing and APK build approval, but it is not yet ready to claim validated ML/XAI behavior or public production release.

## 9. Recommended Work For Week 3

1. Complete EAS authentication and build a preview APK.
2. Test registration, verification, login, session refresh, role navigation, review actions, question workflows, and error recovery against the hosted API on a physical Android device.
3. Add the approved square launcher icon and replace unapproved or temporary production artwork.
4. Confirm the remaining supervisor, ethics, privacy, public-health, source-governance, and Health Expert qualification decisions.
5. Obtain and assess the authoritative dataset before selecting a model or explanation method.
6. Add mobile component, accessibility, and device-flow tests.
7. Add backend contracts only where approved requirements justify search, filtering, aggregate activity, owner feedback, notifications, or revision access.
8. Build and publish an APK only after signing, security, hosted API, and release checks are approved.

## 10. Evidence References

- Week 2 implementation commit: `3c9b463a` - complete Health Expert mobile workflow.
- Render preparation commit: `4fa5df86` - add backend runtime and service requirements.
- Hosted PostgreSQL commit: `f200f42c` - support hosted database connection URLs.
- Mobile implementation evidence: `reports/chw-mobile-screen-implementation.md` and `reports/reviewer-mobile-screen-implementation.md`.
- Role audits: `reports/chw-role-completeness-audit.md` and `reports/reviewer-mobile-screen-audit.md`.
- Research boundary: `docs/research/phase_2_3_implementation_report.md`.
- Deployment instructions: `docs/android-apk-deployment.md`.
