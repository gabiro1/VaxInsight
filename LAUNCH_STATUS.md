# VaxInfo Google Play launch status

**NOT READY** • Phase 1 audit • 2026-12-30 • `launch/01-audit` • base `1cc1fb4e`

Scope includes the existing local changes (224 modified entries, one deletion and 91 untracked entries). The base commit alone cannot reproduce these results. Only this report is a Phase 1 deliverable. No production access, real messages, publishing, cloud builds or application fixes.

## Evidence and decisions

Windows, Node 26.15.1, Python 3.15.3, PostgreSQL 19. Backend ran in a temporary source copy without project .env files, with disposable credentials and a separate loopback cluster. The pytest fixture drops the public schema. Only rerun against a fresh disposable database. Mobile export used a loopback API and disabled dotenv. Output below excludes payloads, credentials and clinical content.

| Check | Result | Evidence and follow-up |
|---|---|---|
| Backend regression suite | FAIL | `python -m pytest -q --tb=line --disable-warnings --log-disable=urllib3` → 1 failed, 480 passed, 7 skipped, 11 warnings in 107.65s. Exit 1. Review skips and warnings before release. |
| Account deletion coverage | FAIL | `tests/test_supervisor_workflow.py:482` raises TypeError in `test_hard_delete_removes_owned_questions_and_analysis_runs`. Both service calls omit current_password, required at backend/app/services/auth.py:955. Update fixtures and verify ownership cleanup while retaining password checks. This test stops before deletion. |
| Existing security and deletion unit tests | PASS | Both `test_backend_security_audit.py` and `test_account_deletion.py` ran in the focused set with no failures in those files. Includes role denial, JWT checks, rate-limit keys, dependent cleanup and last-admin protection. Initial run disabled pytest logging and broke the caplog fixture. Normal capture removed that harness error. |
| Mobile contracts | PASS | From mobile, `node --test --test-reporter=spec tests/*.test.cjs` → 127 tests, 127 pass, 0 fail, 0 skipped. |
| Client requests | PASS | `node --test tests/client_requests.test.cjs` → 2 pass, 0 fail. |
| Python environment | PASS | `python -m pip check` → No broken requirements found. Existing environment only. |
| Python lint | FAIL | `ruff check backend/app tests --statistics --no-cache` → 143 errors, 111 automatically fixable. Triage separately from security findings. |
| Clean installation | NOT TESTED | Both npm ci runs stalled and were stopped. Retry on a reliable registry connection. Existing dependencies used for builds. Fresh Python install also outstanding. |
| Mobile dependencies | FAIL | `npm audit --json` → 14 findings (1 critical, 4 high, 9 moderate). High/critical group includes cross-spawn, css-select, domutils, node-forge and ws. Review transitive paths and runtime exposure before upgrading. |
| Web dependencies | FAIL | Same command in frontend → 2 findings (1 high involving postcss, 1 moderate). Both npm audits include development tooling. |
| Python vulnerability scan | NOT TESTED | Full pip-audit installation stalled. Fallback queried PyPI version JSON for all 22 installed direct backend requirements. All 22 returned empty vulnerability lists. Transitive packages remain unchecked. |
| Expo compatibility | FAIL | Offline `expo install --check` exited 1. expo-clipboard 7.0.1 vs expected ~58.0.4. Confirm online, align and retest clipboard behavior. |
| Android JS export | PASS | `expo export --platform android --max-workers 3` → Android Bundled 75468ms, 3998 modules, 7.7 MB Hermes bundle. Exit 0. |
| Web production build | PASS | `npm run build` → compiled successfully in 41s, 54/54 static pages, exit 0. Retried with copied dependencies after a cross-drive junction caused a module resolution failure. |
| Play artifact | FAIL | mobile/eas.json sets both builds to internal APK. GitHub workflow creates a release. Add a separate store AAB profile and keep automatic publication out of the audit. |
| Native validation | NOT TESTED | 1.0.11 (13), com.VaxInfo.mobile. Installed React Native defaults show target 36. Verify final manifest, permissions, signing, native library compatibility, install and upgrade on signed AAB. No adb, emulator, Java, Gradle or EAS on PATH. |
| Environment and HTTPS | FAIL | Both EAS profiles and mobile fallback share hosted API. Next rewrites also point there. mobile/app.json requests cleartext traffic. Isolate staging, enforce HTTPS and inspect merged manifest. |
| Privacy disclosure | FAIL | mobile/src/policies.json:23 and frontend/lib/policies.json:23 explicitly leave question/submission retention unconfirmed. Establish retention and deletion rules and match both policies to actual storage, providers and backups. |
| Public privacy and deletion access | NOT TESTED | Mobile settings, web account form and authenticated DELETE exist. Test in-app and external web paths, public discoverability, identity verification, reassigned records and actual deletion with disposable users. Verify public URLs without production contact in this phase. |
| Secrets | NOT TESTED | Limited git log pattern scan across local refs and selected source extensions found zero matching commits. No tracked .env, JKS, keystore or PEM filenames. Hermes scan found 14 embedded sk- substrings, all preceded by letters, no confirmed credential. Complete history and signed artifact scan still required. |
| Health data containment | NOT TESTED | Static guest update templates and SQL parameter hiding exist. backend/app/main.py:293 includes exception tracebacks. Verify redaction across exception chains, access logs, telemetry, analytics and all outgoing templates with synthetic markers and local sinks. No real delivery. |
| Authorization and abuse controls | NOT TESTED | Verify every privileged route and cross-account read/write, token expiry, input limits and throttling end to end. Partial coverage above. |
| AI and clinical safety | NOT TESTED | Existing QA tests included. tests/health_cases.json absent. Validate uncertainty, emergency escalation, misinformation, personal experiences, off-topic requests and prompt injection. Verify dated sources, held-out precision/recall/F1 and confusion matrix where classification applies, and SHAP explanations. Obtain clinical sign-off. |
| Device and user journeys | NOT TESTED | Exercise registration, verification, login, logout, recovery, guest access, saved results, review workflows, notifications, accessibility, permissions, offline/slow/error recovery and constrained devices in staging. |
| Staging web and rollback | NOT TESTED | Confirm routes, isolated API, deployment configuration and recovery without publishing. |
| Play Console and research | NOT TESTED | Confirm account eligibility, app access instructions, health declaration, Data safety, content rating, audience, listing, privacy URL and deletion URL. Confirm ethics authorization and consent before participant data use. |
| Apple distribution | N/A | Android launch only. |

## Official checks

- [Android App Bundle](https://developer.android.com/guide/app-bundle) and [target API](https://support.google.com/googleplay/android-developer/answer/11926878?hl=en) apply to new phone apps. The retrieved guidance specifies Android 16 / API 36 or higher. Recheck at submission.
- [Testing eligibility](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en) requires at least 12 continuously opted-in testers for 14 days for personal accounts created after 13 November 2023 before applying for production access.
- Verify [Health apps declaration](https://support.google.com/googleplay/android-developer/answer/14738291?hl=en), [Data safety](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en) and [account deletion](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en) against the release artifact and external deletion resource.

## Next three actions after approval

1. Isolate nonproduction endpoints, remove release cleartext allowance, triage critical/high dependencies and restore reproducible installs.
2. Repair deletion test coverage, validate data handling and logging, and obtain operator decisions on retention and deletion.
3. Build the Play profile, verify signed Android behavior in isolation and complete safety evaluations before submission.

**Owner actions** — confirm developer account type/date, package identity and signing ownership. Confirm retention, privacy and support details. Arrange qualified health professional review and any required ethics approval. Provide a test device or isolated test track when needed. Keep credentials in an approved secret store. No production action is authorized.

**Stopped after Phase 1.** Phase 2 requires explicit approval.

## Phase 2 • launch/02-blockers • NOT READY

- Fixed both deletion test calls, added public /legal/delete-account instructions and email request link, described active database deletion and guest exceptions. Operator must confirm retention, backup handling and support address.
- Suppressed access log payloads, removed persistence tracebacks, reduced email and slow-query detail, added multilingual urgent routing and injection/dosage handoff tests. See [NHS emergency signs](https://www.nhs.uk/conditions/anaphylaxis/). Clinical and translation review still required.
- Added play store AAB profile (code 14), explicit cleartext manifest restriction, separate preview API check, no production fallback. Configure EXPO_PUBLIC_API_URL in EAS preview and API_PROXY_URL for same-origin web deployment. Signed device testing outstanding.
- Isolated pytest 492 passed, 7 skipped. Mobile 128/128. npm audit reported zero on both revised lockfiles after overrides and Expo clipboard alignment. Major transitive upgrades need clean build and native validation. Final reruns below supersede interim checks.
- Commits include local edits already present in touched files to keep dependent implementations together. Other edits remain in place. No remote changes.


## Phase 3 • launch/03-analytics

Opt-in first-use milestones, day 1/7/30 return counters and skippable fixed-choice survey after seven days away. Settings shows admins 30-day totals. No user identifier or raw answer in event storage. Best-effort counters can miss offline events. Return days and first milestones are tracked per consenting installation, not per account. No crash payload collection.
Evidence: node usage test 1 passed, isolated feature and OpenAPI tests 7 passed. Confirm consent copy and local translations before launch. Apply the Alembic migrations on an isolated environment first.


## Phase 4 • launch/04-feedback

Settings → Idea board. Signed-in submissions stay pending. A separate administrator can publish, plan, complete or discard ideas. No author identifiers in listings. Per-account rate limits and a unique vote key apply. Disposable PostgreSQL feature + OpenAPI suite 8 passed after correcting a migration ID collision, including non-admin denial, pending visibility and duplicate vote rejection. Assign a moderator to reject personal or sensitive submissions.


## Phase 5 • launch/05-loops

Explicit opt-in at mobile registration, preference in Settings, verified accounts only. Authenticated activity resets the reminder. Worker is off by default. Mock sender verified signup and inactive_7d exactly once across repeated runs, including suppressed unverified and opted-out accounts. Isolated suite 495 passed, 7 skipped. Revised Android export 4,002 modules, website 55/55 pages using updated dependency copies. No email delivered.
Owner: see [Loops setup and copy](docs/loops-launch.md). Configure sender domain, event workflows, unsubscribe suppression, secure credentials and scheduler after approval. Provider and inbox delivery untested. [Loops send event](https://loops.so/docs/api-reference/send-event).


## Phase 6 • launch/06-screenshots

Five 1080×1920 mockups, feature graphic 1024×500, 512×512 icon and separate Android launcher artwork. Seven files passed app-launch check_assets.py and visual inspection. Source captures are the existing guest demo screens under vaxinfo-promo/assets/screenshots. No live records. Rebuild with node tools/store-assets.cjs, which needs those local source images. Compare with signed Android screens and secure clinical approval before submission. [Play asset guidance](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en). [Preview](docs/play-preview.png).

