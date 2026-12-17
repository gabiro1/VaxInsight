# Private mobile workflow coverage

The entries below describe the signed-in app. The Android user journeys have not been rendered or exercised on a device. Node tests execute role and data helpers and inspect navigation declarations. The backend tests use synthetic data and an in-memory SQLite database.

| Backend endpoint | Role | Dashboard entry → screen and action | Evidence |
|---|---|---|---|
| POST /human-questions | Community member, CHW or Health Expert | Home → Ask a Health Expert → send → Question Detail. The signed-in chat composer also links to the human form. | human-questions.test.cjs, offline_human_questions.py |
| GET /review/human-questions | Health Expert with question.review | Home or Review Queue → Private questions for Health Experts → select question | human-questions.test.cjs, offline_human_questions.py |
| POST /review/human-questions/{id}/answer | Health Expert with question.review, other than asker | Private questions → selected question → optional citations and routing correction → Send answer to asker | offline_human_questions.py tests a single decision and repeat conflict |
| GET /questions and /questions/{id} | Original asker | Home → My Questions → Question Detail → private answer and expert-supplied citations or pending message | offline_human_questions.py, human-questions.test.cjs |
| GET /private-fact-checks and /private-fact-checks/{id}/eligible; PUT /narratives/{id}/private-fact-check/assignment | Assignment manager | Home or Admin → Private fact-checks → select eligible CHW and Health Expert | offline_fact_checks.py, private-fact-check.test.cjs |
| GET /private-fact-checks and /narratives/{id}/private-fact-check; PUT .../draft; POST .../submit | Currently assigned CHW | Home → Private fact-checks → save, submit or revise returned draft | offline_fact_checks.py, private-fact-check.test.cjs |
| GET /private-fact-checks and /narratives/{id}/private-fact-check; POST .../decision | Currently assigned Health Expert | Home or Review Queue → Private fact-checks → approve, return or reject exact submitted revision | offline_fact_checks.py, private-fact-check.test.cjs |
| GET /narratives/{id}/tracking | Authenticated original submitter | Narrative Detail → Track Narrative → approved private response and sources | offline_fact_checks.py, private-fact-check.test.cjs |

## Whole-project API and screen inventory

The ten router mounts in `backend/app/main.py:293–342`, four nested routers, and the root handler yield 107 decorated application operations. Paths below omit `/api/v1` except for the unversioned root. Source references use the route module and decorator line. Client names refer to `mobile/src/api/client.js`. Screen names refer to `mobile/src/screens`. Each row is a source trace. The private-workflow tests above and the session tests below add behavioral evidence. Physical Android verification is pending for every row.

| Source | Operation | Intended actor | Entry and screen or operational consumer | Client action |
|---|---|---|---|---|
| admin:78 | `GET /admin/permissions` | Administrator | Admin dashboard → AdminPermissions | listAdminPermissions |
| admin:112 | `GET /admin/roles` | Administrator | Admin dashboard → AdminRoles | listAdminRoles |
| admin:138 | `GET /admin/roles/{role}` | Administrator | Admin dashboard → AdminRoleDetail | getAdminRole |
| admin:161 | `GET /admin/users/{user_id}/permissions` | Administrator | Admin dashboard → AdminUserDetail | getAdminUserPermissions |
| admin:381 | `GET /admin/audit-events` | Administrator | Admin dashboard → AdminAudit | listAdminAuditEvents |
| admin:457 | `GET /admin/invitations` | Administrator | Admin dashboard → AdminInvitations | listAdminInvitations |
| admin:502 | `GET /admin/invitations/{invitation_id}` | Administrator | Admin dashboard → AdminInvitationDetail | getAdminInvitation |
| admin:533 | `POST /admin/invitations/{invitation_id}/revoke` | Administrator | Admin dashboard → AdminInvitationDetail, AdminInvitations | revokeAdminInvitation |
| admin:576 | `DELETE /admin/invitations/{invitation_id}` | Administrator | Admin dashboard → AdminInvitationDetail | deleteAdminInvitation |
| admin:632 | `GET /admin/users` | Administrator | Admin dashboard → AdminAssignmentManagement, AdminUsers | listAdminUsers |
| admin:676 | `GET /admin/users/{user_id}` | Administrator | Admin dashboard → AdminUserDetail | getAdminUser |
| admin:707 | `GET /admin/dashboard/summary` | Administrator | Admin dashboard → AdminDashboard, Home | getAdminDashboardSummary |
| analysis:37 | `GET /analysis/dataset-summary` | CHW or Health Expert | Resources → Analysis Insights → AnalysisInsights | getAnalysisDatasetSummary |
| analysis:61 | `GET /analysis/model` | CHW or Health Expert | Resources → Analysis Insights → AnalysisAbout, AnalysisInsights | getAnalysisModel |
| analysis:85 | `GET /analysis/explanations/global` | CHW or Health Expert | Resources → Analysis Insights → AnalysisGlobalExplanation | getGlobalAnalysisExplanation |
| analysis:111 | `POST /analysis/predict` | CHW or Health Expert | Resources → Analysis Insights → AnalysisPrediction | predictAnalysis |
| analysis:154 | `POST /analysis/explanations/local` | CHW or Health Expert | Resources → Analysis Insights → AnalysisExplanation | getLocalAnalysisExplanation |
| auth:80 | `GET /auth/accept-invitation` | Public or invitation/token holder | Invitation email → HTML browser form | — |
| auth:164 | `POST /auth/accept-invitation` | Public or invitation/token holder | Invitation email → HTML browser form | — |
| auth:223 | `POST /auth/register` | Public or invitation/token holder | Account → Welcome → Register | register |
| auth:289 | `POST /auth/login` | Public or invitation/token holder | Account → Welcome → Login | login |
| auth:336 | `POST /auth/invitations` | Administrator | Admin dashboard → AdminInvitationDetail, AdminInvite | createInvitation |
| auth:416 | `POST /auth/invitations/accept` | Public or invitation/token holder | Account → Invitation link → InvitationAccept | acceptInvitation |
| auth:469 | `POST /auth/refresh` | Signed-in account | Account → AuthContext on session refresh | refresh |
| auth:507 | `POST /auth/logout` | Signed-in account | Account → Account confirmation | logout |
| auth:529 | `POST /auth/logout-all` | Signed-in account | Account → all-device confirmation | logoutAll |
| auth:555 | `POST /auth/password/change` | Signed-in account | Account → EditPersonalDetails | changePassword |
| auth:592 | `POST /auth/password-reset/request` | Public or invitation/token holder | Account → PasswordReset | requestPasswordReset |
| auth:631 | `POST /auth/password-reset/confirm` | Public or invitation/token holder | Account → PasswordResetConfirm | confirmPasswordReset |
| auth:671 | `POST /auth/email/verify` | Public or invitation/token holder | Account → VerifyEmail | verifyEmail |
| auth:720 | `POST /auth/email/verify/resend` | Public or invitation/token holder | Account → EditPersonalDetails, VerifyEmail | resendEmailVerification |
| auth:757 | `PATCH /auth/me` | Signed-in account | Account → EditPersonalDetails | updateProfile |
| auth:814 | `DELETE /auth/me` | Signed-in account | Account → Settings | deleteAccount |
| auth:845 | `PATCH /auth/admin/users/{user_id}/status` | Administrator | Admin dashboard → AdminUserDetail | updateAdminUserStatus |
| auth:907 | `PATCH /auth/admin/users/{user_id}/role` | Administrator | Admin dashboard → AdminUserDetail | updateAdminUserRole |
| auth:967 | `GET /auth/token-check` | Signed-in account | Authenticated token diagnostic | — |
| auth:987 | `GET /auth/me` | Signed-in account | Account → AuthContext on session restore or profile refresh | getMe |
| dashboard | `GET /dashboard/question-counts` | Signed-in asker with question.read.own | Health Expert Home → own pending and answered questions | getOwnerQuestionCounts |
| dashboard | `GET /dashboard/summary` | Narrative owner with narrative.read.own | Home → Home, NarrativeList | getPersonalDashboardSummary |
| fact_checks:20 | `PUT /narratives/{narrative_id}/private-fact-check/assignment` | Assignment administrator | Role Home → Private fact-checks → PrivateFactChecks | factCheckAction |
| fact_checks:25 | `GET /narratives/{narrative_id}/private-fact-check` | Currently assigned staff | Role Home → Private fact-checks → PrivateFactChecks | factCheckDetail |
| fact_checks:30 | `PUT /narratives/{narrative_id}/private-fact-check/draft` | Assigned CHW | Role Home → Private fact-checks → PrivateFactChecks | factCheckAction |
| fact_checks:35 | `POST /narratives/{narrative_id}/private-fact-check/submit` | Assigned CHW | Role Home → Private fact-checks → PrivateFactChecks | factCheckAction |
| fact_checks:40 | `POST /narratives/{narrative_id}/private-fact-check/decision` | Assigned Health Expert | Role Home → Private fact-checks → PrivateFactChecks | factCheckAction |
| fact_check_queue:27 | `GET /private-fact-checks` | Administrator or currently assigned staff | Role Home → Private fact-checks → PrivateFactChecks | factCheckQueue |
| fact_check_queue:52 | `GET /private-fact-checks/{narrative_id}/eligible` | Assignment administrator | Role Home → Private fact-checks → PrivateFactChecks | factCheckStaff |
| health:14 | `GET /health` | Operations | Service probe or API discovery | — |
| health:31 | `GET /health/database` | Operations | Service probe or API discovery | — |
| human_questions:24 | `POST /human-questions` | Community, CHW or expert | Home → AskHuman → AskHumanScreen | askHuman |
| human_questions:43 | `GET /review/human-questions` | Health Expert other than asker | Home / Review Queue → HumanQuestionScreens | humanQueue |
| human_questions:50 | `POST /review/human-questions/{question_id}/answer` | Health Expert other than asker | Home / Review Queue → HumanQuestionScreens | answerHuman |
| narratives:73 | `POST /admin/narratives/import` | Administrator | Admin dashboard → AdminNarrativeImport | importNarratives |
| narratives:171 | `POST /narratives` | Guest or permitted author | Home / Narratives → NarrativeComposer | createNarrative |
| narratives:249 | `POST /narratives/track` | Holder of reference and tracking code | Public Account → TrackNarrative | trackNarrative |
| narratives:290 | `GET /narratives` | Authorized original owner | Home / Narratives → Home, NarrativeList | listNarratives |
| narratives:329 | `GET /narratives/published` | Public | Resources → ApprovedNarratives | listPublishedNarratives |
| narratives:372 | `GET /narratives/{narrative_id}/history` | Authorized original owner | Home / Narratives → NarrativeHistory | getNarrativeHistory |
| narratives:416 | `GET /narratives/{narrative_id}/tracking` | Authorized original owner | Home / Narratives → TrackNarrative | getNarrativeTracking |
| narratives:454 | `GET /narratives/{narrative_id}` | Authorized original owner | Home / Narratives → NarrativeComposer, NarrativeDetail | getNarrative |
| narratives:489 | `PATCH /narratives/{narrative_id}` | Authorized original owner | Home / Narratives → NarrativeComposer | updateNarrative |
| notifications:28 | `GET /notifications/preferences` | Signed-in account | Account / Settings → notification settings → Notifications | getNotificationPreferences |
| notifications:57 | `PATCH /notifications/preferences` | Signed-in account | Account / Settings → notification settings → Notifications | updateNotificationPreferences |
| notifications:92 | `POST /notifications/devices` | Signed-in account | Account / Settings → notification settings → Notifications | registerNotificationDevice |
| notifications:128 | `DELETE /notifications/devices/{device_id}` | Signed-in account | Account / Settings → notification settings → AuthContext, Notifications | deleteNotificationDevice |
| questions:91 | `POST /questions` | Guest or authorized asker | Home / Resources → QuestionComposer | createQuestion |
| questions:146 | `GET /questions/{question_id}/public` | Public with published question ID | Public detail by ID → QuestionDetail | getPublicQuestion |
| questions:185 | `GET /questions` | Original asker | Home / Resources → QuestionList | listQuestions |
| questions:206 | `GET /questions/{question_id}` | Original asker | Home / Resources → QuestionDetail | getQuestion |
| questions:242 | `POST /questions/{question_id}/analysis` | Original asker | Home / Resources → QuestionDetail | requestQuestionAnalysis |
| questions:287 | `GET /review/questions` | Health Expert with question.review | Missing dashboard entry → QuestionReviewQueue | listQuestionReviewQueue |
| questions:311 | `GET /review/questions/{question_id}` | Health Expert with question.review | Missing dashboard entry → QuestionReviewDetail | getQuestionForReview |
| questions:340 | `POST /review/questions/{question_id}/response` | Health Expert with question.review | Missing dashboard entry → QuestionReviewDetail | publishProfessionalResponse |
| assignment_options | `GET /reviews/assignment-options` | Assignment administrator | Admin → Assignments → select narrative and Health Expert | assignmentOptions |
| reviews | `POST /narratives/{narrative_id}/assignment` | Assignment administrator | Admin → Assignments → Create review assignment | createAssignment |
| reviews:171 | `POST /narratives/{narrative_id}/assignment/reassign` | Assignment administrator | Admin → Assignments → AdminAssignmentManagement | reassignAssignment |
| reviews:223 | `POST /narratives/{narrative_id}/assignment/revoke` | Assignment administrator | Admin → Assignments → AdminAssignmentManagement | revokeAssignment |
| reviews:260 | `GET /reviews/assignments` | Manager or assigned expert | Review Queue / Admin Assignments → AdminAssignmentManagement, ReviewQueue, reviewer | listAssignments |
| reviews:305 | `GET /reviews/assignments/{assignment_id}` | Manager or assigned Health Expert | Review Queue / Admin Assignments → ReviewDetail | getAssignment |
| reviews:344 | `GET /reviews/assignments/{assignment_id}/status` | Manager or assigned Health Expert | Review Queue / Admin Assignments → Detail reads status through getAssignment; standalone read has no direct caller | getAssignmentStatus |
| reviews:383 | `POST /reviews/assignments/{assignment_id}/status` | Manager or assigned Health Expert | Review Queue / Admin Assignments → ReviewDetail | updateAssignmentStatus |
| reviews:432 | `POST /reviews/assignments/{assignment_id}/review` | Assigned Health Expert (subject to route permissions) | Review Queue / Admin Assignments → ReviewDetail | submitReview |
| reviews:481 | `GET /reviews/assignments/{assignment_id}/history` | Manager or assigned Health Expert | Review Queue / Admin Assignments → ReviewHistory | getReviewHistory |
| vaccine_content:28 | `GET /vaccine-content` | Public | Resources → Official vaccine information → AdminVaccineContent, Home, OfficialVaccineInfo, Resources | listVaccineContent |
| vaccine_content:60 | `GET /vaccine-content/{content_id}` | Public | Resources → Official vaccine information → VaccineArticleDetail | getVaccineContent |
| vaccine_content:87 | `POST /admin/vaccine-content` | Administrator | Admin dashboard → AdminVaccineContent | createVaccineContent |
| main:344 | `GET /` | Operations | Service probe or API discovery | — |

## Offline verification

The mobile command `npm.cmd --prefix mobile --offline --ignore-scripts test` passed 78 tests. The Node suite includes source-contract checks and behavioral tests for session revocation ordering and failure. The guarded backend command `.venv\Scripts\python.exe -IB` passed 1 test in `tests/offline_account_sessions.py`, 6 in `tests/offline_fact_checks.py`, and 2 in `tests/offline_human_questions.py`. The account test exercised the real route with two synthetic refresh sessions for the caller and one for another account. Android rendering and PostgreSQL locking were outside this run.

## Reverse checks and outstanding work

| Priority | Finding and acceptance criterion |
|---|---|
| High, implemented | Account offered current-device logout only. All signed-in roles now have a separate confirmed all-device action. Server success precedes local cleanup. Failure leaves a retry path. See `end-all-sessions.test.cjs` and `offline_account_sessions.py`. |
| High, implemented | Admin Assignments now offers paginated metadata selectors and creates an initial review assignment. Evidence: offline_initial_assignment.py covers permission dependencies, selector fields, eligibility, pagination and stale creation. initial-assignment.test.cjs exercises request shaping and duplicate suppression. Rendered Android and simultaneous PostgreSQL transactions remain pending. |
| Medium, policy-dependent | Legacy QuestionReviewQueue and detail have a public-answer action and route declarations but no inbound reviewer dashboard entry. Confirm publication and source-question eligibility before exposing the entry. Test private exclusions and an explicit public-recipient confirmation. |
| Medium, owner decision | Settings → Privacy policy displays the unavailable notice. No dedicated consent operation appears among registered endpoints. Supply approved EN/RW text and define any consent version, withdrawal and retention requirements before collecting consent. |
| Verification | NotificationInbox consumes Expo events and account-keyed local storage. Notification preferences and device registration are separate API operations. Verify delivery and device permission denial on Android. |
| Verification | AnalysisResults consumes the prediction supplied by the prior screen; local and global explanations have separate requests. Verify deployed model and dataset approvals, model artifacts, and calibration claims before release. |

Database health, token diagnostics, root metadata, browser invitation handling, migrations, session maintenance, offline research/training and notification delivery jobs are operational or server-side surfaces. The inbox, appearance/language settings and report sharing also have local behavior without dedicated endpoints. The mobile implementation plan calls for navigation and fixture coverage. Source connectivity alone leaves rendered Android navigation, accessibility, English/Kinyarwanda layout, push delivery, and full transport unverified. Exercise both migrations and concurrent decisions against a deliberately provisioned disposable PostgreSQL instance before release. Research/data approvals and operational privacy decisions require the owner.

The human question queue is shared among eligible Health Experts. Narrative fact-checks use per-object staff assignments. Legacy question analysis and public professional publication use separate actions. PostgreSQL concurrency, Android navigation and accessibility, bilingual layout, and device-to-API delivery still require integration verification.

### Administrator FAQ publishing

| Operations | Authority and reachable entry | Observable outcome |
| --- | --- | --- |
| GET /faqs?locale=en, rw or fr | Mobile Help and Next.js /help | Only the selected locale's published snapshots. Existing bundled Help remains usable with no published rows or when the request fails. |
| GET /admin/faqs, POST /admin/faqs, PUT /admin/faqs/{id} | vaccine_content.manage; mobile Administrator dashboard â†’ Manage FAQs or Next.js /admin/content | Separate product support and health drafts. Editing advances the version and removes approval from the draft. The existing published version stays visible. |
| GET /review/faqs, POST /review/faqs/{id}/approve | Active Health Expert; mobile Home â†’ Review health FAQs or web professional question review list | A human approves the displayed health revision and its one to five distinct, attributed HTTPS citations. The server never fetches them. |
| POST /admin/faqs/{id}/publish or /archive | Content manager, same editorial desk | Explicit audited publication or removal. Drafts, archived entries and staff identities are excluded from public results. |

Migration `p9r0s1t2u3v4` follows `o8q9r0s1t2u3`. It adds an empty FAQ table and refuses a populated downgrade. A locale represents a separately authored entry; there is no translation or content backfill.

Offline checks: `.\\.venv\\Scripts\\python.exe -IB tests/offline_faqs.py` (4 passed); `npm.cmd --prefix mobile --offline --ignore-scripts test` (103 passed, including the three FAQ mobile/web client and navigation tests). `node --test tests/faq-web-render.cjs` (2 passed) rendered the FAQ section for guest, administrator and reviewer fixtures. Nine changed JSX modules parsed. Before release, apply the migration on disposable PostgreSQL and exercise competing edits, expert decisions and archive/public reads. Render each role journey on Android and in Next.js. Have editors review locale copy and independently approve actual entries before publishing.

### Optional guest response email

| Operation | Entry and observable result | Evidence |
| --- | --- | --- |
| POST /guest-alerts/status, /guest-alerts/subscribe, /guest-alerts/verify and /guest-alerts/unsubscribe | Existing verified guest question or narrative tracking â†’ Optional email alerts. Enter address with affirmative consent, then enter the separate code received by email. Opt-out removes the address and pending events. All settings calls require the reference and private tracking code in the request body. | tests/offline_guest_alerts.py; mobile/tests/guest-alerts.test.cjs (client behavior and screen source) |
| Internal dispatch | A new private guest question answer or a newly approved guest narrative message queues one event within the answer transaction for an already verified subscription. Dispatch rechecks current visibility, subscription and feature switches. Email contains generic localized text only. | Fake SMTP tests cover both paths, expiry, withdrawal, stale revisions, retries and manual lookup. |

**Activation.** Apply migration o8q9r0s1t2u3 after disposable PostgreSQL acceptance. Set GUEST_EMAIL_ALERTS_ENABLED only after the team approves guest consent copy, retention and mail delivery. RATE_LIMIT_ENABLED and the applicable GUEST_EXPERT_QUESTIONS_ENABLED or GUEST_CASE_FOLLOWUP_ENABLED are required. Use the existing SMTP_HOST, SMTP_PORT, SMTP_FROM, SMTP_USE_TLS=true and SMTP_USER/SMTP_PASSWORD if your relay requires authentication. Keep request and response bodies out of proxy and application logs.

On the approved deployment schedule the existing backend Python environment to run `python -m app.services.guest_alerts` from the backend directory once per minute. Each run handles up to 30 due events and clears expired pending subscriptions. A verification code is single-use and expires after ten minutes. Each delivery attempt has a ten-second SMTP socket timeout. Failed sends retry with backoff up to five attempts. A process failure after SMTP acceptance can produce a duplicate. Exhausted or suppressed events are discarded. A failed outbox insert leaves the original answer available and emits a generic warning. Withdrawal deletes the address; verified addresses otherwise remain until withdrawal or case deletion. Determine any shorter maximum retention before activation.

Use a fake relay to check concurrent answer/withdraw/dispatch ordering, throttling and FK cascades on disposable PostgreSQL. Verify both tracking screens, opt-in, verification and withdrawal in all three languages on physical Android. Live SMTP setup and release remain separate.

### Published article reports

| Operation | Role and mobile path | Evidence |
| --- | --- | --- |
| POST /vaccine-content/{article_id}/reports | Signed-in vaccine_content.read â†’ Official vaccine information â†’ published article detail â†’ Report article. Categories are misleading or inappropriate, with an optional 500-character private note. One receipt per reader and revision. | tests/offline_article_reports.py and mobile/tests/article-reports.test.cjs |
| GET /admin/article-reports | vaccine_content.manage â†’ Administrator dashboard â†’ Article reports. Open reports paginate by ID, 20 per page. Reports show the article, reported version, category and note. | Same suites; source-level navigation checks |
| POST /admin/article-reports/{report_id}/decision | From that queue, dismiss or resolve the report once. The audit records the report, article, revision, decision and moderator. The public article is unchanged. | Same suites; PostgreSQL concurrency and physical Android pending |

Scope is published vaccine registry articles only. Private submissions, emergencies and adverse-event reporting are outside this workflow. Migration n7p8q9r0s1t2 creates the report table; a populated downgrade is refused. Verify rate limiting and simultaneous submissions and decisions on disposable PostgreSQL, then complete the reader and moderator journeys on Android.

### Account-free private expert questions

| Operation | Role and mobile entry | Verification |
| --- | --- | --- |
| POST /guest-human-questions | Guest Home â†’ Private guest question â†’ Ask privately â†’ receipt. Save the reference and secret code. No email or account required. | offline_guest_questions.py handler; guest-expert-question.test.cjs client and navigation source |
| POST /guest-human-questions/track | Guest Home â†’ Private guest question â†’ Track, or track directly from receipt. Credentials travel in the request body. Returns pending or the human answer and expert-supplied sources. | Same suites |
| GET /review/human-questions and POST /review/human-questions/{id}/answer | Active Health Expert with question.review â†’ private queue â†’ question â†’ send one answer. Guest entries identify private-code delivery. | offline_guest_questions.py and offline_human_questions.py |

Migration m6o7p8q9r0s1 adds a nullable hash without changing existing question modes. GUEST_EXPERT_QUESTIONS_ENABLED defaults to false and requires active rate limiting. Before enabling it, review the guest notice, retention, lost receipt handling and abuse controls. Test simultaneous answers and lookup limits on disposable PostgreSQL and all three interface languages on Android. The existing question intake supports English and Kinyarwanda.

### Private guest follow-up

| Endpoint | Role and mobile entry | Evidence |
| --- | --- | --- |
| POST /guest-follow-up/read and /guest-follow-up/message | Guest receipt or manual tracking â†’ verified case â†’ Private follow-up. Both calls take the existing reference and code in the body. | tests/offline_guest_cases.py and mobile/tests/guest-follow-up.test.cjs |
| GET /assignments/{id}/guest-follow-up and POST /assignments/{id}/guest-follow-up/approve | Health Expert Home â†’ assigned reviews â†’ guest review detail â†’ private follow-up â†’ explicitly approve and deliver to this guest. The existing active narrative review assignment scopes access. | Same suites. Android rendering and PostgreSQL locking and rate limits require acceptance. |

Apply migration l5n6o7p8q9r0 before enabling GUEST_CASE_FOLLOWUP_ENABLED. It defaults to false. Enable only after the owner approves the guest notice, retention and lost-code process and verifies rate limiting on a disposable installation. Status tracking requires neither this setting nor email. Resolved cases are read-only; this feature provides no guest closure or reopening action. Only current-version approved expert messages and guest-authored messages are projected. Existing public reviews are independent.

### Explicit private resolution

| Operation | Role and mobile journey | Evidence |
| --- | --- | --- |
| POST /narratives/{id}/private-fact-check/resolve | Assigned active Health Expert → Private fact-checks → approved current revision → mark resolved. Sends the displayed approval version. A repeated request for that revision returns its receipt. | tests/offline_fact_checks.py handler and migration tests, mobile/tests/private-fact-check.test.cjs action and route source checks |
| Authenticated tracking and personal dashboard | Original submitter → tracking → approved response and resolution status, or Home → resolved count. This count is included in approved replies. A later narrative edit removes the old revision from both projections. | tests/offline_owner_dashboard.py, tests/offline_fact_checks.py. Android rendering and PostgreSQL concurrency pending. The in-process HTTP contract test also requires a platform where asyncio can start under the socket guard. Windows runs the route handlers directly. |
