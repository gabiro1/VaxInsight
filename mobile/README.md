# VaxInfo Mobile

The mobile app is a JavaScript Expo/React Native client for the existing VaxInfo API.

## Development

1. Copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_URL` for the device or emulator.
   Without an override, the client uses the hosted Render API at
   `https://vaxinsight-api.onrender.com/api/v1`.
2. Install dependencies with `npm install`.
3. From the repository root, start PostgreSQL, apply migrations, start the API,
   and launch Expo in one command:

```powershell
npm start
```

For API-only development with automatic reload, run this from the repository root:

```powershell
npm run api
```

The API uses `0.0.0.0` so a physical device can connect over Wi-Fi. The startup
script detects the current computer LAN IP before Expo bundles the app, so an IP
change does not require manually editing `.env`. The manual API command is:

```text
.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port 8000
```

The equivalent backend-directory command is:

```text
..\.venv\Scripts\python.exe -m app.cli serve --host 0.0.0.0 --port 8000
```

If Android still reports `ConnectException`, verify that the phone is on the same
Wi-Fi network, the LAN IP in `EXPO_PUBLIC_API_URL` is current, and Windows Firewall
allows TCP port `8000`.

4. Start Expo with `npm start`.

To enable the in-app **Contact support** action, set the support mailbox before
building the app:

```text
EXPO_PUBLIC_SUPPORT_EMAIL=support@example.org
```

If this is not configured, the Help and Support screen still provides FAQs and
explains that the project administrator must provide the support contact.

Push notifications are enabled from Home or Settings > Notifications. The
screen requests device permission, registers the Expo push token with the API,
and saves the user's notification frequency. After a successful analysis, the
backend arms a reminder using that cadence; the daily default sends one reminder
after 24 hours and repeats daily while the device remains registered. Because this uses a native Expo
module, create a new Android or iOS build after installing dependencies; Expo
Go/web cannot receive production push notifications reliably.

Android emulator API example:

```text
EXPO_PUBLIC_API_URL=http://10.0.2.2:8000/api/v1
```

### Invitation links with Expo Go

Installed builds use `VaxInfo://` links. Expo Go uses an `exp://` link. For a
physical phone, start Expo with `npx expo start --lan`, then set this backend
environment value using the LAN address shown by Expo:

```text
MOBILE_DEEP_LINK_BASE_URL=exp://<your-computer-lan-ip>:8081/--
ACCOUNT_ACTION_BASE_URL=http://<your-computer-lan-ip>:8000/api/v1/auth
```

Keep the phone and computer on the same network, restart the backend, and send a
new invitation. The email will contain a normal clickable HTTP link to the
backend landing page; that page contains the desktop password form and the Expo
Go handoff link. Revoke and resend invitations created with the old configuration.

The welcome photograph is currently loaded from Unsplash as
`assets/welcome-clinic-hero.jpg`. Replace it with
approved/licensed project photography before production release; attribution is
recorded in `assets/ATTRIBUTION.md`.

The app does not invent ML output, medical conclusions, Health Expert data, or role
capabilities. Published vaccine information and approved public narrative messages
are readable without an account. Guest questions and narratives use the same
validated backend workflows as authenticated submissions, while personal history,
review workflows, and administration remain gated by the backend session and role.

## Supported Workflows

- Public auth: registration, sign-in, password reset, email verification, and invitation acceptance.
- Public information: approved vaccine updates, source-backed articles, and sanitized approved narrative messages.
- Questions: guests and permitted authenticated users can submit questions and receive a public-safe AI answer; question history and repeat-analysis actions remain authenticated and owner-scoped.
- Account: email-change request, verification resend, password change, session expiry recovery, and confirmed logout.
- Owner narratives: create, list, detail, edit, and revision history for `community_member` and `chw` accounts; Health Experts remain assignment-scoped.
- Approved narrative communication: CHW narratives stay private until a Health Expert supplies an approved public message; only published messages appear in `ApprovedNarratives`.
- Health Expert workflow: assigned queue, `in_review` transition, evidence-backed review submission, approved-publication message, escalation, and review history.
- Administrator workspace: dashboard, user directory, account role/status changes, staff invitations, invitation revocation, audit log, role permissions, permission catalogue, own narrative workspace, and source-backed vaccine-content publishing.
- Analysis workspace: authorized CHW and Health Expert users can inspect dataset/model metadata, submit bounded text, view model-associated scores, and inspect global/local SHAP explanations through the Phase 5 API.
- Analysis results can be shared as a sanitized text report; submitted text is intentionally excluded.

The question and professional-response workflow remains separate from the narrative
research workflow. Guest submission and public answered-question views are available
without authentication; question history remains authenticated and owner-scoped.

Password-reset and invitation links use the `VaxInfo://` scheme. The invitation
token is consumed internally by the deep link; invitees only see the acceptance
page and password fields, not a token input:

- `VaxInfo://reset-password/:token`
- `VaxInfo://invite/:token`

Email verification uses a six-digit OTP sent to the registered email address.
After a successful OTP verification, the API returns a session and the app
opens Home without a separate sign-in step.

The mobile client does not expose administrator narrative assignment management.
ML/XAI screens are connected to the approved API contract for authorized prototype
testing, but production exposure still requires dataset, privacy, language, and
public-health governance approval.
