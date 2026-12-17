# VaxInfo Mobile Missing-Screen Tracker

Updated: 2026-11-25

This tracker separates client work that can be completed against the current
backend contracts from work that must not be fabricated in the mobile client.

## Implemented In This Pass

| Gap                                       | Status   | Evidence                                                                                                                                                                                           |
| ----------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App initialization failure/retry          | COMPLETE | `InitializationFailureScreen`, font bootstrap retry, and auth restore retry are wired through `App.js`, `AuthContext`, and `RootNavigator`.                                                        |
| Welcome asset fallback                    | COMPLETE | `CinematicHero` renders a branded gradient when the bundled hero image reports an error.                                                                                                           |
| Approved narrative topic filtering        | COMPLETE | `ApprovedNarrativesScreen` derives topic chips and sends the backend `topic` filter.                                                                                                               |
| Approved narrative pagination             | COMPLETE | `ApprovedNarrativesScreen` tracks `page`/`total_pages` and loads additional pages.                                                                                                                 |
| Inactive account after email verification | COMPLETE | `VerifyEmailScreen` shows a non-retryable inactive-account state for the backend `403` contract.                                                                                                   |
| Notification settings retry               | COMPLETE | Notification preference/device failures have a full-screen retry state.                                                                                                                            |
| Notification device disable               | COMPLETE | Registered devices can be unregistered and stale `404` registrations are cleared locally.                                                                                                          |
| Notification inbox loading/retry          | COMPLETE | The inbox no longer flashes an empty state and protects account-scoped storage from key-switch races.                                                                                              |
| Invalid detail-route parameters           | COMPLETE | Admin detail, narrative history, and review history screens show a recoverable invalid-route state.                                                                                                |
| Resources retry state                     | COMPLETE | Learning-material failures expose an explicit retry action.                                                                                                                                        |
| Document-picker failure state             | COMPLETE | Admin narrative import catches picker failures.                                                                                                                                                    |
| Narrative/review history pagination       | COMPLETE | History screens honor backend `total_pages` and provide load-more actions.                                                                                                                         |
| Guest Help and Support route              | COMPLETE | `HelpSupport` is registered in the public stack.                                                                                                                                                   |
| Role-safe post-login destinations         | COMPLETE | Pending guest narrative/question destinations are checked against the authenticated role.                                                                                                          |
| Professional question review              | COMPLETE | Existing queue/detail screens are registered for the legacy reviewer route; they are not part of primary Health Expert navigation.                                                                 |
| Assignment management                     | PARTIAL  | Administrators can inspect current assignment metadata and reassign/revoke through existing contracts; creating a new assignment remains blocked by the missing eligible-narrative queue endpoint. |

## Existing And Verified

| Area                               | Status   | Evidence                                                                                                 |
| ---------------------------------- | -------- | -------------------------------------------------------------------------------------------------------- |
| Guest/public content screens       | EXISTING | Public Home, Resources, vaccine content, article detail, and approved narratives are routed.             |
| Authentication and account screens | EXISTING | Login, registration, OTP, reset, invitation, profile, settings, and deletion flows are routed.           |
| CHW/community narrative screens    | EXISTING | Owner list, composer, detail, history, and status-only activity are connected.                           |
| Health Expert review screens       | EXISTING | Assignment queue, detail, review, escalation, evidence, and history are connected.                       |
| Administrator screens              | EXISTING | Dashboard, users, invitations, audit, roles, permissions, content, and import are connected.             |
| Analysis/XAI screens               | EXISTING | Dataset/model, prediction, results, global/local explanations, and responsible-use states are connected. |

## Deferred By Product Or Backend Contract

| Gap                                                              | Status                  | Reason                                                                                                                             |
| ---------------------------------------------------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| First-launch onboarding and completion state                     | OPTIONAL                | No approved onboarding content or completion policy.                                                                               |
| New assignment creation queue                                    | BLOCKED                 | Backend exposes assignment mutation endpoints but no manager-safe list of eligible submitted narratives.                           |
| Persistent/server-backed notification inbox                      | BLOCKED                 | Backend exposes device registration and preferences, not notification list/read/unread APIs.                                       |
| Owner-visible review outcomes, notes, evidence, or clarification | BLOCKED                 | No approved owner-safe response contract.                                                                                          |
| Reviewer search/status/sort filters                              | BLOCKED                 | Current review API supports pagination only.                                                                                       |
| Question-list pagination                                         | BLOCKED                 | Current question API is unpaginated.                                                                                               |
| Draft vaccine-content listing/editing                            | BLOCKED                 | Backend exposes create and published reads, not draft management.                                                                  |
| Persistent narrative/question/review drafts                      | OPTIONAL                | No server draft API; local persistence needs product approval.                                                                     |
| Device-level offline detection                                   | OPTIONAL                | Shared `OfflineState` exists, but no approved connectivity behavior is defined.                                                    |
| Sign out all devices                                             | OPTIONAL                | Backend route exists, but no mobile product requirement or client contract is approved.                                            |
| Distinct suspended/deactivated/pending login screens             | CONTRACT GAP            | Login intentionally returns generic authentication failures.                                                                       |
| Browser password-reset form                                      | EXTERNAL WEB DEPENDENCY | Mobile deep link and JSON API exist; browser route requires a web frontend.                                                        |
| Legacy professional-question review as primary navigation        | INTENTIONAL             | The screens are reachable for compatibility, but the active mobile workflow remains CHW narrative review and approved publication. |
| Production analysis governance screens/policy                    | POLICY BLOCKED          | Production use requires provenance, privacy, language, and human-review approval.                                                  |
| Version enforcement and maintenance screens                      | OUT OF SCOPE            | No backend policy or endpoint exists.                                                                                              |
| Vaccination scheduling, stock, outreach, adverse-event reporting | OUT OF SCOPE            | No approved backend contract exists.                                                                                               |

## Test Coverage Gap

The repository currently validates mobile source contracts and Expo bundling.
Rendered React Native/device tests are still a separate follow-up because the
project has no approved native test harness. The implemented screens have
source-contract coverage; physical-device behavior remains unverified.
