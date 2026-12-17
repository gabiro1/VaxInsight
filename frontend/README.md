# VaxInfo frontend

This is the Next.js JavaScript frontend for VaxInfo. It keeps the mobile visual system as the source of truth and reads authenticated workspace data from the FastAPI API:

- Space Grotesk for display and heading text
- DM Sans for body and interface text
- Warm cream background `#F3EEE3`
- Near black workspace surface `#111111`
- Orange accent `#D9541E`
- Rounded surfaces, 24px page gutters, and a four point spacing rhythm

## Run it

```text
npm install
npm run dev
```

Create `.env.local` from `.env.example` when the API is running somewhere other
than the local default. The browser API base URL is controlled by
`NEXT_PUBLIC_API_URL`.

For local browser development, allow the frontend origin in the backend `.env`:

```text
CORS_ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
```

The footer QR code and download button point to the APK. When the site is opened
on `localhost`, the QR code uses the public EAS artifact URL so a phone does not
receive an unusable `localhost` link. On a deployed or LAN host, it uses that
host's `/downloads/vaxinfo-mobile-1.0.7.apk` path. Set `NEXT_PUBLIC_APK_URL` to
override this behavior. For local-network testing, run Next.js on the LAN
interface and set that variable to the computer's LAN IP. The APK is an EAS
preview build using the hosted API configuration from `mobile/eas.json`.

Build verification:

```text
npm run build
```

## Structure

- `app/` contains one dedicated folder for every public, auth, workflow, analysis, and administrator route.
- `components/landing/` contains the landing page composition.
- `components/pages/` contains reusable page level compositions for each workflow family.
- `components/app/` contains the authenticated shell, remote loading/error states, status pills, tables, and workspace panels.
- `components/motion/` contains the shared Framer Motion and GSAP primitives.
- `lib/api.js` contains the browser API client for authentication, public content, narratives, questions, reviews, analysis, notifications, and administrator operations.
- `components/auth/AuthProvider.js` stores the current browser session in `sessionStorage`, refreshes access tokens, and exposes the authenticated user to protected screens.
- `lib/data.js` contains only navigation and editorial copy. Database-backed records are not seeded in the frontend.
- `docs/animation-guidelines.md` records the motion rules for future changes.

## Route groups

- Public: `/`, `/home`, `/ask`, `/submit-narrative`, `/resources`, `/vaccine-info`, `/approved-narratives`, `/narratives/track`, `/questions/[questionId]/public`, `/help`, `/profile`
- Access: `/auth`, `/login`, `/register`, `/forgot-password`, `/verify-email`, `/reset-password/[token]`, `/invite/[token]`, `/session-expired`
- Community: `/workspace`, `/narratives`, `/questions`, `/resources`, `/settings`, `/notifications`
- Health Expert: `/assignments`, `/question-review`
- Analysis: `/analysis`, `/analysis/prediction`, `/analysis/results`, `/analysis/explanation`, `/analysis/global-explanation`, `/analysis/about`
- Administrator: `/admin`, `/admin/users`, `/admin/invite`, `/admin/invitations`, `/admin/assignments`, `/admin/audit`, `/admin/roles`, `/admin/permissions`, `/admin/content`

The landing hero intentionally uses an editorial healthcare image and an abstract signal card instead of a dashboard screenshot. The workspace preview appears later on the page so the hero remains a clear introduction rather than an interface dump.

Protected pages show data returned by the API or an explicit loading, empty, or
error state. The frontend does not fall back to fabricated narratives, accounts,
assignments, analysis scores, or vaccine updates. The API currently exposes
notification preferences and device registrations, but not notification inbox
history, so the notifications screen reports that boundary instead of inventing
messages.
