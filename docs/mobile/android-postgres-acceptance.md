# Android and disposable PostgreSQL acceptance

## Evidence boundary and candidate identity

The controlling source is **60-Day Implementation Plan: Vaccine Data Interpretation Mobile Application**, `docs/Job Description/Jovial Job Desc.pdf`, especially sections 4–7. The proposal in the same directory and `docs/mobile/implementation_plan.md` serve different purposes. The mobile subplan describes the Expo implementation of the Phase 6 Flutter deliverable. Expo React Native is the chosen mobile baseline. The requirements inventory's historical statement that the plan was missing is superseded by this file identification. The earlier scope-alignment description of all questions as inactive predates private human questions. Consult [the current parity matrix](../mobile-private-workflow-parity.md) for separate owner, staff and public routes.

Baseline on 2026-12-04: main at `55a4b09b4e8d4d4a26cb6e8af7dabb20c0fc84a7`, with working-tree changes. Expo manifest `com.VaxInfo.mobile`, version 1.0.7, Android versionCode 9. The API declares 1.0.0. A commit alone cannot identify the changed source. Record the export digest, actual installed runtime/version, device model, Android/API level, language, date, and tester with each result. A Metro run uses a development bundle. A static export digest and manifest version do not identify an installed signed APK.

| Plan gate | Current evidence and disposition |
|---|---|
| Phases 1–2, days 1–16 | Requirements, source assessment and preparation reports exist. Check provenance, language suitability and owner decisions separately. Synthetic fixtures exercise schemas only. |
| Phases 3–4, days 17–32 | Model and explanation implementations and reports exist. Real-model validation, calibration, human interpretation and representative-language evidence require separate review. |
| Phase 5, days 33–40 | Endpoint parity and isolated tests cover authorization, owner delivery and role-specific actions. Full PostgreSQL migration/HTTP integration and concurrent writers need execution on a permitted host. |
| Phase 6, days 41–50 | Expo navigation, EN/RW paths and helper tests exist. Rendered interaction, accessibility, layout and lifecycle require a device. |
| Phase 7, days 51–56 | Historical commands and counts in the Phase 7 report describe an earlier snapshot. Current isolated suite results appear below. Timings from that report do not cover the new workflows. |
| Phase 8, days 57–60 | Collect immutable artifact identity, role evidence, test results, dispositions and handover owner. Native package installation/signature and distribution checks require a separately approved candidate. |

## 1. Run the socket-free checks from PowerShell

Use the checkout root with its existing dependencies. Keep this shell separate from production and development shells. These commands need no project dotenv file.

```powershell
Set-Location 'D:\PROGRAMMING\INTERN PROJECT\vaccine-ai'
$ErrorActionPreference = 'Stop'
$py = (Resolve-Path '.\.venv\Scripts\python.exe').Path
foreach ($suite in 'offline_guards','offline_question_provider','offline_account_sessions','offline_fact_checks','offline_human_questions','offline_initial_assignment') {
    & $py -IB "tests/$suite.py"
    if ($LASTEXITCODE -ne 0) { throw "Failed: $suite" }
}
npm.cmd --prefix mobile --offline --ignore-scripts test
if ($LASTEXITCODE -ne 0) { throw 'Mobile suite failed' }
```

Observed: guards 3, provider 3, account sessions 1, private fact-checks 6, human questions 2, initial assignment and lab seed 4, mobile 83 (including guest receipt and response-body timeout). The guard suite deliberately rejects a missing disposable marker. SQLite route tests do not establish PostgreSQL lock behavior.

Offline Android static export passed on 2026-12-04 with 3,400 modules and 62 assets. Hermes bundle SHA-256 267385FB5CB9449BFC793686EFE519393854819C0F9118F468288B9BE18DDE6E. Metadata SHA-256 1871F22F93635505F6E1C895A64ED74784B42533EA7CD674CE39CCAA582F0007. Installed-device evidence remains pending.

## 2. Run the PostgreSQL gate on an approved local lab host

Use a host permitted to bind loopback, with PostgreSQL binaries already on PATH. The restricted Windows sandbox previously rejected socket binding. Stop there if denied. No project database URL or service is required. Both commands below provision a new temporary loopback cluster, supply synthetic settings, disable external providers/push and application dotenv discovery, migrate the fresh database, and clean up their own cluster on normal exit.

```powershell
Get-Command initdb,pg_ctl,createdb -ErrorAction Stop
& $py -IB tests/offline_backend.py --target disposable
if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL gate failed' }
```

Require zero failures **and no skipped integration cases**. Check the runner includes database isolation, synthetic analysis integration, and two concurrent decisions on the same fact-check revision (one succeeds, one conflicts). File migration head includes private questions after private fact-checks. Record revision, case counts and skips. Capture no database URLs/passwords. This gate was not run in this review.

In a separate root shell on that host, repeat the `$py` assignment and leave the following foreground process open:

```powershell
& $py -IB tests/offline_backend.py --target disposable --device-lab
```

Pass startup only after successful migrations, six synthetic account inserts and API startup on 127.0.0.1:8765. If that port is occupied, stop and resolve the lab conflict. Each run starts empty. All six addresses use `@example.org`; local parts are `owner`, `peer`, `manager`, `chw`, `expert`, and `second-expert`. Their disposable fixture password is `Synthetic-Lab42!`. Use only these test identities.

## 3. Prepare the offline Android runtime

Use an isolated lab workstation and one or two dedicated Android test devices (or emulators) with USB debugging, an already installed compatible Expo Go runtime, and no Internet egress. Disable cellular and Wi-Fi. Keep the OS firewall in force. Exclude push registration, external source-link opening, email delivery and support links. The existing EAS preview and production profiles target a hosted API and are unsuitable for this exercise. Android tooling and a device were unavailable in this checkout session.

In a fresh PowerShell process, set the following *before* invoking Expo. Use the existing local CLI and cached dependencies. Record any native-module incompatibility as blocked.

```powershell
Set-Location 'D:\PROGRAMMING\INTERN PROJECT\vaccine-ai\mobile'
$env:EXPO_NO_DOTENV = '1'
$env:EXPO_NO_TELEMETRY = '1'
$env:EXPO_OFFLINE = '1'
$env:EXPO_PUBLIC_API_URL = 'http://127.0.0.1:8765/api/v1'
$expo = (Resolve-Path '.\node_modules\.bin\expo.cmd').Path
$exportDir = Join-Path $env:TEMP ('vax-acceptance-export-' + [guid]::NewGuid().ToString('N'))
& $expo export --platform android --max-workers 1 --output-dir $exportDir
if ($LASTEXITCODE -ne 0) { throw 'Android export failed' }
Get-ChildItem $exportDir -Recurse -File | Get-FileHash -Algorithm SHA256
Get-Command adb -ErrorAction Stop
adb devices
```

Select the dedicated device serial from that output. Repeat the two mappings on the second device for overlapping-role tests. Use only a host where this USB development workflow is permitted.

```powershell
$serial = Read-Host 'Dedicated test-device serial'
adb -s $serial reverse tcp:8765 tcp:8765
if ($LASTEXITCODE -ne 0) { throw 'Lab API mapping failed' }
adb -s $serial reverse tcp:8081 tcp:8081
if ($LASTEXITCODE -ne 0) { throw 'Metro mapping failed' }
& $expo start --localhost --offline --go --port 8081
```

Open `exp://127.0.0.1:8081` in the installed Expo runtime. First sign in as the synthetic owner and confirm the new account has empty lists. A hosted URL, unexpected account, unexpected existing record, transport failure or unavailable fixture means **stop**. Do not substitute a hosted build, disable Android security controls, or retry against a project database.

## 4. Exercise roles and record observable outcomes

Use an independent account session for each role; sign out on a shared test device between roles. For each pending test, record **PASS**, **FAIL** or **BLOCKED**, synthetic reference, expected/observed text, and sanitized screenshot or reason. Leave credentials, tokens and tracking codes out of the record. Run the whole sequence in English, then repeat with a new reference in Kinyarwanda. Preserve exact synthetic response strings so unintended disclosure is visible.

1. **Owner submission.** Home → Narratives → create `QA claim A`, optional source `synthetic leaflet`. Record the generated reference. Reopen My Narratives → Detail → Track. Pass if the original owner sees its own submission and no approved private reply. Peer must have an empty own list.
2. **Initial expert assignment.** Use a second submission `QA claim B`. Manager → Admin → Assignments → Create review assignment → select B’s reference → Lab expert → confirm creation. Expect one active assignment; B disappears from the eligible selector. Selectors show only reference and staff label. Expert → Review Queue finds B; second expert cannot find it there. Do not perform a public publication. With two managers' sessions select B before either saves; after the first succeeds the second must see a stale-selection message and a reload path.
**Guest receipt and tracking (EN and RW).** Sign out, open the narrative composer from guest Home and submit a synthetic claim once. Expect a receipt with both a reference and a private code. Use its Track action, confirm tracking and verify the synthetic submission. Return through the guest tracking menu and repeat with both fields. A different synthetic code must yield no record. Keep the code and reference out of logs, screenshots and the evidence sheet. On failure record platform, API host category, elapsed time, HTTP status if available and whether the receipt appeared. A browser on the development PC can use host loopback; Android loopback requires the documented USB mapping. An emulator without that mapping uses its host alias. Never test against the hosted default.

3. **Private fact-check assignment.** Manager → Private fact-checks → reference A → select Lab chw and Lab expert → Assign staff. CHW → Home → Private fact-checks → A → save `draft V1` with source title `Synthetic source`, URL `https://example.invalid/qa`. Reopen A to verify the save; submit. The owner tracking view, guest tracking and approved public feed must never show V1.
4. **Return, revise, approve.** Assigned expert → Review Queue → Private fact-checks → A → note the revision number → return with `internal V1`. Only assigned staff see feedback. CHW opens returned work, changes response to `final V2`, resubmits. Expert must see V2 and its new revision before approving. In a second already-open expert session a stale decision must conflict. Reopen authenticated owner tracking: only V2 and its approved source appear. Peer, guest and public feed must not see V2, either draft, or internal feedback. Repeat with a separate case rejected by the expert; the owner receives no private response.
5. **Human-directed question.** Owner → Home → Ask a Health Expert → submit `Hello QA`. Expect pending private detail, no chat shortcut or analysis action. Expert → Home or Review Queue → Private questions → select → Send answer to asker `Human reply QA`. A repeat/stale decision must fail. Owner → My Questions → Detail shows exactly that reply. Peer sees no such question. CHW has the asking entry only. Manager lacks this expert queue. Keep the legacy public-answer queue outside this journey.
6. **All-device session behavior.** Sign in as owner on two devices. Cancel Account → Sign out on all devices once; both sessions remain usable. Confirm it, verify local sign-out, then allow the other access token to expire and try an authenticated refresh. Expect sign-in required. Do not treat an unexpired access token as a failed revocation. Verify peer remains signed in on its independent session.
7. **Phase 6 analytics.** As CHW or expert open Resources → Analysis Insights → Prediction with `synthetic review example`. Record result, model version and limitations; inspect global and local explanations. A missing explanation must be labeled or reported as unavailable; record that as incomplete integration. Inspect the share preview without sending it. Confirm entered narrative text is excluded and unavailable scores are distinct from measured zero.
8. **Android behavior.** For the preceding screens check EN/RW labels, accessibility focus, large text, keyboard covering primary actions, Back navigation, app background/resume, and a retry after temporarily disconnecting the USB lab mapping. Reconnect only to the same lab. A repeated tap must not create two decisions or assignments.

## 5. Close the lab and hand over evidence

Stop Metro and the lab API normally with Ctrl+C so the runner's finally block stops its temporary cluster. Remove the two lab USB mappings using `adb -s $serial reverse --remove tcp:8765` and the same command for `tcp:8081`. Record cleanup or its failure, suite results, export identity, device/runtime identity, matrix row, locale, tester/date, failures, remaining decisions and retest owner. Preserve only synthetic artifacts. The manifest and a Metro session alone cannot attest to a signed installable package.

Open verification includes independent connection races for initial assignment and human-question answers, Android-to-API transport, offline/error recovery and authenticated delivery. PostgreSQL rollback rehearsal must use disposable fixtures, including private-question downgrade refusal when private rows exist. Research provenance, language/clinical review, policy wording and distribution sign-off remain separate decisions. Intentional exclusions here are production migration, signing/publishing, cloud EAS builds, real datasets, external providers, legacy public posting, notification delivery, and production-service tests.
