# VaxInfo Public Guest Access Implementation Report

Audit date: 2026-11-17

## Scope

This report records the existing mobile and FastAPI implementation before the
public guest-access changes. The current worktree already contains the Expo
mobile client, authenticated role workflows, and published-content backend
routes. Existing work was preserved.

## Already Implemented

- Expo React Native mobile application with DM Sans, Space Grotesk, existing
  light and dark themes, shared buttons, cards, state views, and floating
  bottom navigation.
- Welcome, authentication choice, login, registration, email verification,
  password reset, invitation, session-expiry, account, settings, help, and
  role-specific screens.
- JWT access and refresh-token storage, refresh rotation, logout, email
  verification, and authenticated API retry handling in `AuthContext`.
- Public `GET /api/v1/vaccine-content` and
  `GET /api/v1/vaccine-content/{content_id}` routes. The service filters by
  `status = published` and returns source-backed content only.
- Public `GET /api/v1/narratives/published`, which returns only the sanitized
  approved publication projection.
- Mobile vaccine information list, article detail, resources hub, and approved
  narrative feed using those public routes.
- Authenticated question submission/history and owner-scoped narrative
  submission/history/detail flows.
- Backend permission and role boundaries for community members, CHWs,
  reviewers, and administrators. Private question, narrative, review,
  dashboard, and administration routes require authenticated permissions.
- Shared loading, empty, retry, network/API, unauthorized, conflict, and
  session-expiry state components.

## Partially Implemented

- The welcome action currently enters authentication rather than opening a
  public Home screen.
- `HomeScreen` is implemented as an authenticated workspace. It can load
  public vaccine content, but it does not render a complete unauthenticated
  public Home experience.
- The existing floating bar is role-aware for authenticated users, but there
  is no guest variant with Home, Updates, Resources, and Profile destinations.
- The Home profile icon navigates to the authenticated account screen. There
  is no guest profile popover or role-filtered account menu.
- Guest restricted-feature entry currently uses the authentication-choice
  screen and does not preserve the original question or narrative destination
  through successful login/registration verification.
- Resources loading currently falls back to an empty learning-resource state
  without distinguishing an unavailable backend from an empty publication
  registry.

## Missing And To Be Added

- Public Home route and native guest Home content using real published vaccine
  data and an honest empty state.
- Guest floating navigation while keeping the authenticated bar and role-aware
  destinations unchanged.
- Guest/authenticated profile popover with authorized menu entries, About
  information, optional configured support, and logout handling.
- Shared authentication-required explanation for question and narrative
  submission, with login/create-account actions.
- Pending restricted destination handling so successful authentication returns
  the user to the requested feature.
- Guest-safe profile destination for the bottom navigation.

## Backend And External Blockers

- No backend endpoint is required for the guest flow: the needed public reads
  already exist and are published-only.
- The public vaccine-content list has no pagination contract; the client must
  use the existing list response and must not invent query or response fields.
- The hosted backend at `https://vaxinsight-api.onrender.com` returned HTTP 503
  for `/`, `/health`, `/api/v1/vaccine-content`, and `/openapi.json` during this
  audit. Local source and backend tests remain the authoritative contract for
  implementation verification until the deployment is available.
- Public content and learning resources remain empty until an administrator
  publishes approved records. The client must not seed or fabricate health
  information, dates, or source metadata.
- Support is only a real menu option when a support process is configured;
  the existing client uses `EXPO_PUBLIC_SUPPORT_EMAIL` for contact support.
- ML/XAI output, private records, reviewer notes, and administrative data are
  outside guest access and remain blocked or protected by the existing backend
  permissions.
