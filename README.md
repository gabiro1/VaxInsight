# Vaccine AI

## Project Title

A Mobile Application Based on Explainable Artificial Intelligence
for Intelligent Health Communication on Vaccine-Related Narratives.

## Overview

Vaccine AI is a research and software development project that aims
to develop a mobile application integrated with Machine Learning
and Explainable Artificial Intelligence (XAI).

The system will support the interpretation and communication of
vaccine-related data through machine learning analysis and
explainability techniques.

## Main Technologies

- Python
- Pandas and NumPy
- Scikit-learn
- XGBoost (if justified by the dataset)
- SHAP
- LIME (optional)
- FastAPI
- PostgreSQL or SQLite
- Expo React Native mobile application

## Project Architecture

Dataset
|
Data Assessment and Preprocessing
|
Machine Learning Model
|
Explainable AI (SHAP)
|
FastAPI Backend
|
Mobile Application

## Project Structure

- backend/: Backend application
- mobile/: Mobile application
- data/: Dataset storage and processing
- notebooks/: Exploratory analysis and experiments
- models/: Trained machine learning models
- reports/: Research reports and figures
- docs/: Requirements, architecture, and research documentation
- tests/: Automated tests

## Important Research Principle

The authoritative project dataset must be assessed before selecting
the final machine learning task, target variable, or model.

No dataset columns, labels, or findings should be assumed before
the dataset is received and examined.

## Current Development Status

The active question-answering data package is now the cleaned, source-backed
`data/authoritative/VaxInfo_Dataset/` package. The local VaxInfo provider uses
its 26 medical-knowledge topics and trained artifacts in `models/vaxinfo/`.
Participant narratives and claims are used for language and routing research
only; they are not presented as verified medical facts.

Rebuild the active models with:

```powershell
.venv\Scripts\python.exe tools\train_vaxinfo_models.py
```

- [x] Python environment established
- [x] Core project dependencies installed
- [x] Initial project structure created
- [x] Phase 1 requirements analysis and candidate dataset assessment
- [x] Phase 2 candidate data preparation, EDA, and split pipeline
- [x] Phase 3 candidate model training and held-out evaluation
- [x] Phase 4 SHAP global and local explanation validation
- [x] Phase 5 authenticated model and XAI API
- [x] Phase 6 React Native/Expo analysis screens
- [x] Phase 7 mobile/API/ML/XAI integration verification
- [ ] Authoritative dataset and data-use approval confirmed
- [ ] Production ML task and intended population confirmed
- [x] Candidate model development and evaluation
- [x] Candidate SHAP explainability
- [x] Initial backend authentication and account foundation
- [x] Backend CHW narrative intake and Health Expert approval workflow
- [x] Mobile narrative submission, review, and approved-publication screens
- [x] Integration and automated testing foundation
- [x] Candidate dataset-driven ML task, model, and SHAP explainability
- [ ] Production analytical approval and device validation
- [ ] Final research documentation and evaluation

## Backend Account Management

The backend supports self-registration for community members and invitation-based
onboarding for staff. Public registration never grants a staff role: CHWs,
Health Experts, and administrators must be invited by an administrator.

- Community self-registration with full name, email, password confirmation, and email verification
- Invitation-based onboarding for CHWs, Health Experts, and administrators
- Account states and server-side role authorization
- Argon2 password hashing
- Short-lived JWT access tokens and rotating persisted refresh sessions
- Password change and reset flows
- Email verification and account status administration
- Self-service hard account deletion with dependent-data cleanup and email reuse
- PostgreSQL-backed audit events and authentication rate limits

For local development, start the complete local stack from the repository root:

```powershell
npm start
```

This starts PostgreSQL if needed, applies all pending migrations, starts the API
on `0.0.0.0:8000`, detects the computer's current LAN IP, configures the mobile
client with that address, and then starts Expo with LAN access. To start only the
API with automatic reload:

```powershell
npm run api
```

The underlying stack script is also available directly:

```powershell
.\tools\start-local.ps1
```

The script defaults to PostgreSQL 18 in its standard Windows installation path.
If PostgreSQL is installed elsewhere, pass `-PostgresBin` and `-PostgresData`.

The manual equivalent is:

```text
alembic upgrade head
```

Start the local API with a device-reachable bind address:

```text
.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --host 0.0.0.0 --port 8000
```

The `0.0.0.0` bind is required when an Android or iOS physical device connects
over Wi-Fi. The mobile client's local URL must use this computer's current LAN IP.

## Backend Test Database

Pytest never uses the development database. `tests/conftest.py` sets
`APP_ENV=test`, selects `vaccine_ai_test` by default, creates it if necessary,
resets only its `public` schema, and runs `alembic upgrade head` before the test
session. The database name must contain a separate `test` segment and must not
match the configured development or production database. No test fixture can
connect to a protected database name.

The configured `DB_USER` must be able to connect to the PostgreSQL maintenance
database and create databases. To use another isolated database, set the
test-only variable before running pytest:

```text
VaxInfo_TEST_DB_NAME=vaccine_ai_test_local
```

If automatic provisioning is not permitted, create the database once as a
PostgreSQL administrator, owned by the configured `DB_USER`, then rerun pytest:

```sql
CREATE DATABASE vaccine_ai_test OWNER postgres;
```

The test bootstrap will reset and migrate that database on each test session.
It never drops the test database or modifies development/production accounts.

Provision the first administrator from the backend directory. The command
prompts for the password instead of accepting it on the command line:

```text
python -m app.cli create-admin --email admin@example.com
```

For local or emergency provisioning without email delivery, create an active,
verified staff account directly from the backend directory. The command prompts
for the password twice and refuses to overwrite an existing email:

```text
python -m app.cli create-staff --email chw@example.com --role chw --full-name "CHW Name"
```

The supported direct-provisioning roles are `chw` and `reviewer`. Use the normal
administrator invitation workflow for production staff onboarding.

Run bounded rate-limit cleanup from the backend directory through an external
scheduler. The defaults remove up to 5,000 expired buckets per invocation:

```text
python -m app.cli cleanup-rate-limits
```

Use `--batch-size` and `--max-batches` to adjust the per-invocation bound.

### Daily post-analysis notifications

The `POST /api/v1/analysis/predict` endpoint arms a reminder after every successful
analysis. The existing native mobile notification screen registers the Expo device
token and defaults the cadence to `daily`. The reminder is sent after the selected
cadence has elapsed from the latest completed analysis; with the daily default, this
is once every 24 hours while the user has a registered device.

Run the reminder dispatcher from the `backend/` directory through an external hourly
scheduler:

```text
python -m app.cli send-daily-analysis-reminders
```

For the Render deployment, create a Cron Job using the same environment and database
as the API, set its schedule to `0 * * * *`, and set `EXPO_PUSH_ENABLED=true`. Apply
the database migration with `alembic upgrade head` before enabling the job. The
dispatcher is safe to run more often than once per hour because each user's reminder
timestamp is persisted and locked during dispatch.

Configure SMTP settings before using invitations, email verification, or
password reset. Production configuration also requires `DEBUG=false`,
`DB_SSL_MODE=require`, and a secret key of at least 32 characters.
Set `ACCOUNT_ACTION_BASE_URL` to the hosted API auth path, for example
`https://vaxinsight-api.onrender.com/api/v1/auth`. The API serves the browser
invitation page at `/accept-invitation`; leave the native `VaxInfo://` links
enabled for mobile users as well.

## LLM Question Answering and Failover

Question analysis can use NVIDIA NIM, OpenAI, Gemini, Groq, and OpenRouter in the
order set by `LLM_PROVIDER_ORDER`. Providers without keys are skipped. If a
provider times out, rejects a request, or returns invalid structured output, the
next configured provider is tried automatically. Answers use published vaccine
content from the approved content registry and remain subject to professional
review.

Copy the LLM settings from `.env.example` into `.env` and add the provider keys
available to the deployment. To use NVIDIA first, set these values:

```text
LLM_PROVIDER_ORDER=nvidia,openai,gemini,groq,openrouter
NVIDIA_API_KEY=your-nvidia-api-key
NVIDIA_BASE_URL=https://integrate.api.nvidia.com/v1
NVIDIA_MODEL=nvidia/nemotron-3.5-bolt-e4b
```

The backend sends the key to NVIDIA only; do not put it in the mobile `.env` or
in any `EXPO_PUBLIC_*` variable. Restart the backend after changing `.env`.
ChatGPT Plus billing is separate from OpenAI API billing; an OpenAI API key needs
API credits or billing enabled.

## Fine-Grained Permissions

The backend uses a centralized static permission catalogue and explicit
role-to-permission mapping. Current permissions protect account administration,
invitations, audit search, owner-scoped narrative operations, Health Expert
review, access to approved public narrative communications, and bounded analysis
and question-answering requests.

See [`docs/permission_management.md`](docs/permission_management.md) for the
assessment, matrix, authorization flow, security boundaries, API changes, and
known limitations.

## Disclaimer

Vaccine AI is intended as a research and decision-support system.
It is not a medical diagnostic tool and does not replace qualified
healthcare professionals.
