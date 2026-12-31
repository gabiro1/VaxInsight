# VaxInfo mobile audit and release checks

[Screen inventory](ROUTES.md) · [Screenshot comparison](qa/index.html) · [Theme preferences](theme.md)

## Findings and changes

The app uses Expo 58, JavaScript, React Native and React Navigation native stacks. The startup gate selects initialization recovery, expired session, pending verification, authenticated or public navigation. The tab bar wraps selected stack screens. Permissions also come from the authenticated user and FastAPI dependencies. No staff role was added.

| Area | Finding | Change |
| --- | --- | --- |
| Home | An empty published-article feed hid the populated knowledge library. Two preview implementations diverged on errors. | One VaccinePreview reads the same cached knowledge query as See all. It displays the first entry, passes the knowledge record into details, and separates loading, retry and empty results. The API provides no publication ordering for this library. This is a preview, not a claim about recency. Learning materials retain the category and locale endpoint. |
| Member Home | A generic permissions message took the space above activity. | Direct question and narrative rows precede personal activity. |
| CHW | A repeated introduction and narrow text column competed with the worker illustration. | One submission action, optional artwork with reserved width, then owner activity. Narrative responses keep their own landing view and empty copy. |
| Expert | Artwork overlapped text at 320 px. The queue header truncated. | Separate text and artwork, omit the image on narrow screens, show the answer review action and preserve narrative counts, queue, FAQ and response destinations. |
| Administrator | Three squeezed metrics and a large decorative Home link. | Label/value rows, missing values shown as dashes, retry and a compact administration destination above platform counts. Existing people, content, roles, access and audit sections remain. |
| Analysis | Unavailable counts looked like zero. | Missing record and split counts use dashes. The refresh error includes retry. |
| Account | Profile and name repeated. Email truncated. Equal-weight outlines buried security. | Single title, wrapping identity, separate role and account status, grouped edit and security rows and a destructive action. No assumed verification. |
| Guest | Generic marketing copy and consent controls preceded tracking. | Guest mode, tracking-code guidance, sign-in and registration, tracking, email notifications and expandable chat privacy. GuestSettings reuses preferences without account deletion or protected notification routes. |
| More | The visible X lived under a native modal. The dismiss layer used an unavailable native absolute-fill alias. | A real close target inside the modal, independent full-screen outside press, scrolling choices constrained above the button, Escape/back handler and reduced-motion support. Choosing a destination still runs after dismissal. |
| Shared controls | One-line headers truncated. Inputs lacked a focus treatment. Dialogs could exceed landscape height. | Wrapping or stacked headers, stronger input outlines, neutral secondary buttons, scrollable dialogs and pickers, compact landscape actions. Knowledge list uses FlatList. |

## Components and accessibility

- [Tokens](../src/theme/tokens.js) keep cream #F3EEE3, ink #111111 and burnt orange #D9541E. Dark surfaces start at #1D1D1D. Space Grotesk headings use 28, 20 and 17. DM Sans body text uses 16 and supporting text uses 13–14. Gutters are 20, ordinary spacing 4–32, grouped corners 14–18 and controls 48–52 minimum where updated.
- [SettingsGroup and SettingsRow](../src/components/SettingsGroup.js) use a shared surface, leading icon, expanding label and optional value, disclosure or destructive action. NarrativeCard and AdminCard retain their content-specific structure. Device rows use 16 padding, a 40 icon, wrapping metadata, explicit current-device text and a 48-high sign-out action. InlineNotice, Skeleton and EmptyState remain shared.
- [ScreenPrimitives](../src/components/ScreenPrimitives.js), [PrimaryButton](../src/components/PrimaryButton.js), [InputField](../src/components/InputField.js), [ConfirmDialog](../src/components/ConfirmDialog.js), [StatusPill](../src/components/StatusPill.js), [Toast](../src/components/Toast.js) and [ChatPreferences](../src/components/ChatPreferences.js) carry the shared updates.
- [RootNavigator](../src/navigation/RootNavigator.js), [BottomTabBar](../src/components/BottomTabBar.js) and [RadialMoreMenu](../src/components/RadialMoreMenu.js) preserve the stack, native back and existing measured article/chat transitions. Theme-aware status icons remain. Navigation bar color is requested from the stack. Android edge-to-edge behavior requires native verification.
- Computed contrast in light/dark themes was 4.71/4.71 for primary button text, 5.63/7.30 for muted text on background, 5.39/6.66 for accent text on its tint, 4.93/6.21 for error text on its tint and 3.84/3.59 for field outlines. These are token checks only.
- Direct screen changes are in [Home](../src/screens/HomeScreen.js), [Vaccine Information](../src/screens/OfficialVaccineInfoScreen.js), [Account](../src/screens/AccountScreen.js), [Settings](../src/screens/SettingsScreen.js), [Device Management](../src/screens/DeviceManagementScreen.js), [Admin](../src/screens/AdminDashboardScreen.js), [Review Queue](../src/screens/ReviewQueueScreen.js), [Private Fact Checks](../src/screens/PrivateFactChecksScreen.js), [Analysis Insights](../src/screens/AnalysisInsightsScreen.js), [Question Composer](../src/screens/QuestionComposerScreen.js) and the notification inbox backdrop. Chat no longer scrolls past its opening message on entry. Guests and members can send questions and request analysis without enabling chat. The opening notice explains storage, review and possible publication. External AI remains optional, with separate guest and account preferences. [Light preview](qa/chat/light.png) · [Dark preview](qa/chat/dark.png) ProfileMenu and CinematicHero also use the supported fill style.

## Device management and deployment

The local development database and disposable test databases were migrated to [y8z9a0b1c2d3](../../backend/migrations/versions/y8z9a0b1c2d3_device_sessions.py). The development upgrade from x7y8z9a0b1c2 preserved all 11 refresh session rows. The four nullable columns and active-family index were verified after the upgrade. Production remains unchanged. Coordinate the API rollout so old workers cannot continue to accept JWTs without session validation.

| API | Behavior |
| --- | --- |
| GET /api/v1/auth/sessions | Active, unexpired owned families, current first then by activity. No-store response. No raw tokens, token hashes, user agents, IP addresses or inferred location. |
| DELETE /api/v1/auth/sessions/{session_id} | Owner-scoped family revocation under the same user lock as rotation. Unknown, expired and foreign UUIDs return 404. Invalid format returns 422. Returns whether the session was current after commit. |
| POST /api/v1/auth/logout-all | Existing global action ends all owned sessions including the caller. |

[Session service](../../backend/app/services/sessions.py) keeps the existing refresh-token family through rotation. [JWT creation](../../backend/app/core/tokens.py) includes sid. [Authentication](../../backend/app/api/dependencies.py) checks subject, family, expiry, account and password state on protected requests. Old JWTs without sid require refresh or sign-in. Activity updates are throttled to one minute. Session revocation applies to subsequent authenticated requests. A disconnected client may retain its last view until its next request.

[Routes](../../backend/app/api/routes/auth.py), [schema](../../backend/app/schemas/auth.py), [model](../../backend/app/models/auth.py), [auth service](../../backend/app/services/auth.py), [mobile client](../src/api/client.js), [auth context](../src/context/AuthContext.js) and [copy](../src/i18n/devices.js) implement the workflow. The migration adds three nullable metadata fields to refresh_sessions, a partial active-family index and a nullable session_family_id to notification_devices. The notification model, registration route and delivery service use that link. Legacy push registrations lack a family link until re-registration. Global logout removes all owned push registrations. Device metadata is a client-reported hint. Multiple logins on one physical device may look identical. Unknown older devices remain unlabeled by OS or client. The new device copy supports English and Kinyarwanda, with English fallback.

## Verification scope

- Mobile Node tests passed 111/111. Expo web and Android exports succeeded. The web application ran in local Chrome with a dedicated PostgreSQL test backend and isolated role fixtures. [Device integration test](../../tests/test_auth_integration.py) covers ownership, rotation, invalid IDs, stale and expired sessions, simultaneous logins, activity, current and global logout, access and refresh rejection, and linked notification cleanup. [Mobile tests](../tests/device-management.test.cjs) cover request shape and modal targets.
- The focused backend run passed 86/86 with six warnings across auth API, integration, tokens, security audit, login, registration, notifications and privacy performance. The [original 12 failures](qa/backend-failures.txt) were reproduced and resolved. The full PostgreSQL suite passed 475/475 with ten warnings about scikit-learn model versions and SQLite date adapters. The fixes cover isolated local answer review fixtures, required user names, manual reassignment after a completed review, question scope, the current dataset version, and the documented API contract. The reassignment regression checks queue visibility, restored submission access, duplicate rejection and both rounds of history.
- Screenshots use real rendered Expo web views and test records. Empty/error/delay and failed deletion responses were simulated for state coverage. Device successes used actual API calls. QA included 320×680 dark, 390×844 light, 430×932 and 740×360 landscape at 120% app text size. Checked Home → knowledge detail, profile, guest preferences, theme and language changes, menu dismissal and re-opening, tracking, editing entry, and revocation confirmation and feedback. The comparison gallery pairs available images and includes additional interaction states. Different runs use different isolated accounts and totals.
- Remaining work includes physical device and screen-reader checks, full keyboard and system inset coverage, full localization and every route, scroll position, density and state combination. Staff mutations, invitation delivery, push delivery and live production data were not exercised through the UI. Screens outside the gallery are source-reviewed only. This is not a release sign-off.

## Android emulator verification

Expo Go 58.0.7 ran the working tree on Android 12 x86_64 at 320 dpi. The guest app connected to the local development API. The floating gear in these captures belongs to Expo Go. The first configuration reported navigation mode 0 but no software buttons were visible. The second used Android gesture mode. The guest flow demonstrated a populated BCG preview, More dismissal with X, outside tap and Android Back, language switching, guest profile access and a persistent dark theme. The welcome slider previously overlapped the language list. The picker now opens in a native modal with scrolling choices and a separate Cancel action.

| Configuration | Captures |
| --- | --- |
| 360 × 760 dp, light | [home](qa/android/home.png) · [updates](qa/android/updates.png) · [more](qa/android/more.png) · [closed](qa/android/closed.png) · [outside](qa/android/outside.png) · [guest profile](qa/android/guest-profile.png) · [settings](qa/android/settings.png) |
| 360 × 760 dp, dark | [dark settings](qa/android/dark-settings.png) · [dark profile](qa/android/dark-profile.png) · [login](qa/android/login.png) · [language](qa/android/language.png) · [dark home](qa/android/dark-home.png) |
| 320 × 640 dp, dark | [small language](qa/android/small-language.png) · [small home](qa/android/small-home.png) · [small more](qa/android/small-more.png) · [small updates](qa/android/small-updates.png) |

Real device push delivery and a standalone release build remain unverified. For local troubleshooting, SQL statement output now requires both DEBUG=true and SQL_ECHO=true. Parameter hiding stays enabled.

## Android Device Management

The Android 12 emulator used Expo Go with a disposable community account on a migrated, isolated PostgreSQL database. A second login through FastAPI TestClient created a real session on the same database. It appears as Unknown device because TestClient provides no recognized platform. No location was inferred.

| Check | Observed result |
| --- | --- |
| [Invalid password](qa/android/invalid-login.png) | Login returned 401. Correcting the password returned 200 and the authenticated profile loaded. |
| [Profile](qa/android/qa-profile.png) → [Device management](qa/android/two-sessions.png) | Two sessions appeared. Only Android was marked This device. |
| [Sign out another device](qa/android/individual-prompt.png) | DELETE returned 200. [Android stayed signed in](qa/android/individual-result.png) and successfully refreshed the list. The other access and refresh tokens both returned 401. |
| [Sign out this device](qa/android/current-prompt.png) | DELETE returned 200. [Guest profile](qa/android/current-result.png) appeared. PostgreSQL showed only the newly created peer session remained active. |
| [Sign out on all devices](qa/android/global-prompt.png) | After signing in again, two sessions were active. POST /api/v1/auth/logout-all returned 200. [Guest profile and success notice](qa/android/global-result.png) appeared. PostgreSQL showed zero active sessions. The other client's access and refresh tokens both returned 401. |

## Android fingerprint sign-in

The normal sign-in form keeps email, password and Sign in in the same positions. Only an enrolled device shows the secondary fingerprint button below Sign in. Guest settings have no fingerprint controls. Sign in with email and password first. Open Settings → Account or [Profile → Account security](qa/android/bio-profile.png). Choose [Fingerprint sign-in](qa/android/b2-setup.png) and enable it using the Android prompt. Any strong biometric enrolled on that Android device can authorize access. Enroll fingerprints in Android Settings. Do not enable this option on a shared device.

[Lock now](qa/android/bio-enabled.png) or restart the app to reach [fingerprint sign-in](qa/android/bio-restart.png). Switching apps alone does not lock the session. The existing password flow remains available. Turning off the feature restores normal session persistence. Ordinary [sign-out](qa/android/b2-confirm.png) ends the active session and keeps [fingerprint sign-in](qa/android/b2-logout.png) available until the original refresh expiry. A successful fingerprint return starts a [new session](qa/android/b2-success.png). Sign out on all devices or revoke the current device to invalidate quick access. If the server cannot complete the exchange, local sign-out clears quick access. A revoked or expired session requires password sign-in again.

The [vault](../src/utils/biometricVault.js) uses an AES-GCM session envelope with an Android authentication-protected key in SecureStore. While unlocked the app can rotate the saved tokens without repeated prompts. The [authentication provider](../src/context/AuthContext.js) checks the saved session against the backend before restoring account access. No password or fingerprint is saved by VaxInfo. Apply [migration z9a0b1c2d3e4](../../backend/migrations/versions/z9a0b1c2d3e4_biometric_grants.py) before deploying the API. POST /api/v1/auth/biometric/logout exchanges the matching access and refresh credentials for a one-use grant. Only its digest is stored on the revoked session. POST /api/v1/auth/biometric/login consumes the grant and creates a new session family. Android protects the credential locally. The backend validates the credential, not fingerprint data.

Android 12 emulator QA used a simulated enrolled finger, Expo Go and a disposable test account. Setup, cancellation, successful unlock, cold restart, manual lock and [server revocation](qa/android/bio-revoked.png) were exercised. On revocation both profile and refresh returned 401. The native prompt belongs to Android. A new native build is needed for installations that lack expo-crypto. Physical devices and standalone APKs were not exercised.
