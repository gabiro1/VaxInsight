# VaxInfo Mobile Missing-Screen Implementation Plan

The 60-day implementation plan's Phase 6 is implemented in this repository with
the existing React Native/Expo client under `mobile/`. Flutter is not used. The
current Phase 6 analysis flow connects that client to the authenticated FastAPI
ML/XAI contracts from Phase 5.

## Phase 1: Finish The Existing Core Journey

1. **Complete**: language controls now appear on all public and account headers.
2. **Complete**: authenticated 401 failures route to `SessionExpiredScreen`.
3. **Complete**: logout confirmation and shared loader/empty/error/offline primitives are available.
4. **Complete**: email OTP verification, resend, password-reset confirmation, and invitation deep-link routes use existing backend endpoints; successful verification opens Home.
5. **Complete**: `AccountScreen` covers supported email, password, and self-service deletion operations.
6. **Complete**: email changes enter an explicit verification-only route after the backend invalidates the old session.
7. **Complete**: dedicated initialization-failure copy and retry are implemented; device-level offline detection remains optional pending product approval.

## Phase 2: Narrative Workflows

1. **Complete**: owner-scoped list, empty, detail, history, submit, update, validation, and conflict states are implemented.
2. **Complete**: community-member and CHW owner screens use only `narrative.create`, `narrative.read.own`, and `narrative.update.own` API paths; Health Experts remain assignment-scoped.
3. **Complete**: composer content remains in memory across recoverable request failures.
4. **Complete**: role-aware Home actions expose owner workflows to community members and CHWs; Health Experts use assignment-scoped review workflows.
5. **Complete**: an active review assignment prevents owner edits from changing the version under review; the API returns a recoverable conflict.
6. **Remaining**: add mobile unit/integration coverage for API fixtures and navigation guards.

## Phase 3: Health Expert Workflow

1. **Complete**: assigned queue from `GET /api/v1/reviews/assignments`.
2. **Complete**: assigned narrative detail and review history with stale-resource states.
3. **Complete**: explicit `in_review`, `reviewed`, and `requires_escalation` interactions use existing endpoints.
4. **Complete**: evidence and notes are submitted only through the backend review contract; no ML or medical conclusions are fabricated.
5. **Remaining**: add mobile unit/integration coverage for status transitions, evidence validation, and 409 recovery.

## Phase 4: Administrator Account Workspace

1. **Complete**: administrator dashboard with user, invitation, role, and session metrics.
2. **Complete**: user directory with search, role/status/email-verification filters, pagination, and recoverable states.
3. **Complete**: sanitized user details, effective-permission inspection, role changes, and lifecycle status changes with confirmations and backend safeguards.
4. **Complete**: staff invitation creation, invitation directory/details, pending invitation revocation, and delivery-expiry feedback.
5. **Complete**: audit log search, expandable sanitized details, role mapping inspection, and permission catalogue screens.
6. **Complete**: administrator-owned narrative navigation and source-backed vaccine-content draft/publish screen.
7. **Complete for existing assignments**: administrator assignment metadata, reassignment, and revocation screens use the existing review contracts; a new-assignment queue remains blocked because the backend does not expose eligible submitted narratives. Account/content administration privileges do not grant raw narrative or research-data access.

## Phase 5: Analysis/XAI Integration

1. **Complete**: the authenticated FastAPI model, dataset-summary, global SHAP,
   local SHAP, and model-information contracts are available to authorized CHW
   and Health Expert accounts.
2. **Complete**: model scores are presented as model outputs, not calibrated
   confidence, and responsible-use/limitation wording is carried into the client.
3. **Complete**: raw submitted text is not repeated on the local explanation
   screen; analysis access remains restricted by the backend permission boundary.
4. **Remaining**: governance approval is still required before production use of
   analytical outputs or feature tokens.

## Phase 6: Vaccine Information And Approved Narrative Communication

1. **Complete**: published, source-attributed vaccine information list/detail
   screens use the backend content contract and show empty/error states when no
   approved content has been published.
2. **Complete**: CHWs can submit vaccine-related narratives with language, topic,
   and source-context metadata; submission remains private and reviewable.
3. **Complete**: Health Experts can inspect assigned narratives and must provide
   a public message before an evidence-supported outcome can be published.
4. **Complete**: guests and authenticated users can read only the published
   public-message projection through the approved narrative feed.
5. **Complete**: Home, Resources, narrative detail, source-link, timeout, and
   CHW navigation states are covered by the current client contract.
6. **Complete**: question/analysis/professional-response screens are available
   only after authentication; guests are directed to sign in before asking.
7. **Complete**: approved-publication rendering, language/topic filtering,
   pagination, stale responses, and navigation guards are covered by current
   mobile source contracts; rendered-device coverage remains a separate harness task.

## Phase 7: CHW Personal Activity

1. **Complete**: CHW Home uses the owner-scoped `GET /api/v1/dashboard/summary`
   endpoint for submitted, under-review, reviewed, and recent narrative data.
2. **Complete**: the endpoint exposes status only and excludes Health Expert notes,
   outcomes, evidence, and other users' records.
3. **Remaining**: confirm whether the status-only owner projection is approved
   as a final product contract; owner feedback and outcomes remain blocked.

## Phase 8: CHW Resources And Verification

1. **Complete**: add the role-aware Resources hub with official vaccine-content
   navigation, approved community narratives, and an honest empty state for
   unavailable learning materials.
2. **Complete**: add source-backed vaccine article detail and original-source
   links using the existing content response contract.
3. **Complete**: add English/Kinyarwanda strings for CHW copy, status labels,
   timeout/validation errors, resources, and article detail.
4. **Remaining**: adopt a component/device test harness and add rendered state
   coverage once the mobile testing stack is approved.

The full research boundary, Phase 1 data requirements, and Phase 3 evaluation
plan are recorded in
`docs/research/phase_2_3_implementation_report.md`.
