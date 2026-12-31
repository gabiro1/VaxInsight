# VaxInfo privacy and performance rollout

## Before public release

Secure AI Labs operates VaxInfo in Rwanda from Sonatube, Kicukiro, Kigali, Rwanda. The public contact is info@secureailabs.org.

The English policies are drafts. Confirm age restrictions, retention periods, legal basis for each use, complaint process, rights request procedure and service providers. Include actual storage locations, subprocessors, cross-border arrangements, backup deletion and security log retention. Translate and review the notices and consent prompts for each supported audience. Set up and test the support mailbox.

Review the Rwandan Data Protection and Privacy Office guidance on [consent and processing](https://dpo.gov.rw/dpp-law/processing-and-quality-of-personal-data), [registration](https://dpo.gov.rw/dpp-law/registration-of-a-data-controller-and-a-data-processor) and [storage and transfers](https://dpo.gov.rw/dpp-law/sharing-transferstorage-and-retention-of-personal-data) with qualified counsel. A checkbox alone does not establish compliance.

These optional public build variables override the supplied organization details. Never put credentials here.

| Business detail | Next.js | Expo |
|---|---|---|
| Legal operator | NEXT_PUBLIC_OPERATOR_NAME | EXPO_PUBLIC_OPERATOR_NAME |
| Public mailing address including country | NEXT_PUBLIC_OPERATOR_ADDRESS | EXPO_PUBLIC_OPERATOR_ADDRESS |
| Monitored support and privacy mailbox | NEXT_PUBLIC_SUPPORT_EMAIL | EXPO_PUBLIC_SUPPORT_EMAIL |

Update both frontend/lib/policies.json and mobile/src/policies.json with the approved language. Replace the statement about the pending retention schedule. Check the website at /legal/privacy, /legal/terms, /legal/cookies and /legal/business. On mobile use Help or Settings. Reconfirm the consent copy whenever the purpose changes.

## Data handling

* Required registration and submission acknowledgements are UI controls. They are not a comprehensive server-side record of all terms acceptances. External AI processing requires a strict boolean opt-in on question creation and each analysis request. The backend defaults to local retrieval and records the AI choice in audit details. On the web the choice lasts for the open conversation. The mobile app remembers both chat choices on the device. Signed-in users manage them under Settings, separately for each account. Guests manage one shared device choice under Profile. Turning off storage and review also turns off external AI. Clearing app storage resets the choices.
* The website remembers the analytics choice under vaxinfo.privacy.v1. A change in the cookie settings stops future counts. The native app sends no optional page analytics. The server increments a daily UTC total for opted-in public visits. It does not count unique people. The endpoint accepts no free-text fields or page identifiers. Rate limits use a separate network-derived bucket. Verify reverse proxy and hosting logs independently.
* The web analysis draft is in memory for up to 15 minutes and clears on session changes. Reloading the page loses the draft. Web sign-in tokens remain in session storage. Protect devices and review access to the script environment.
* The knowledge cache is public and limited to 24 entries for five minutes. The notification preferences cache is scoped to one session for one minute and invalidated on writes and session changes. Menus are memoized by role.
* Only safe UI changes are optimistic. Pending chat messages are removed and draft text restored when sending fails. A timeout can occur after the server has committed. Check history before resubmitting. Publication, authorization and deletion remain server-confirmed.

## Deployment order and verification

1. Back up the database and test the complete Alembic chain on staging. Include the prerequisite v5w6x7y8z9a0 migration. Revision w6x7y8z9a0b1 creates the daily counter and lookup indexes. PostgreSQL needs pg_trgm for email substring search. Confirm extension privileges with the database operator. Ordinary index creation can block writes, so schedule the migration or plan a concurrent rollout for large tables.
2. Apply the reviewed migrations before deploying the backend, then rebuild the website and mobile client. Older clients omit the new AI flag and receive local answers. Keep the API and web version together because the website now requests /questions/threads.
3. Run the query-count tests in tests/test_privacy_performance.py. Verify query plans and write cost with representative PostgreSQL data and inspect production traces for remaining repeated calls. SQLite query-count tests do not measure production latency or PostgreSQL lock behavior.
4. Test decline, accept and withdrawal in a fresh browser. Verify the network panel has no analytics requests before permission and no external AI request without separate permission. Test reduced motion, keyboard navigation, screen readers and large text on actual devices.
5. Check the aggregate with SELECT day, visits FROM daily_public_visits ORDER BY day DESC. Agree on a retention and deletion schedule before collecting production data.
