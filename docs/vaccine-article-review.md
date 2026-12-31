# VaxInfo article review

## Current status

All eleven English editions are private drafts. None has received clinical sign-off. No translation has received clinical sign-off. No production data was changed. Other remains a lookup category. The public knowledge API still represents topic records. Its administration and polio safety records are separated by vaccine. The legacy calendar reference now points to the RBC FY 2025–26 report.

The workbook in data/Other Data was the available structured source. The requested JSON was absent. The vaccine knowledge sheet provided 12 records per category and the source register supplied the original links. The reference cut-off of 30 December 2026 is neither a medical review date nor a publication date.

The routine schedule was checked against [RBC Table 4, page 37](https://www.rbc.gov.rw/fileadmin/user_upload/report_2026/PHS-EPR_Annual_Report_FY2025-26.pdf#page=37). The [16 November HPV expansion](https://rbc.gov.rw/media/details?cHash=e63034103b76a8e36a34017bb14c4572&tx_news_pi1%5Baction%5D=detail&tx_news_pi1%5Bcontroller%5D=News&tx_news_pi1%5Bnews%5D=1423) is separate from the adolescent programme.

## Review checklist

1. Render a private reading copy from the repository root with `.venv/Scripts/python tools/review_vaccine_articles.py .tmp/review.html`. Keep that file outside public asset directories. This command also outputs each edition fingerprint and reading metrics. The counts include section prose, table cells and FAQ text. They exclude headings, captions, quick facts, bibliography and the introductory summary.
2. Check each section against the cited documents. Confirm source titles, publication dates, local eligibility, current formulations, clinical terminology, emergency reporting, advice after vomiting and catch-up rules. The [evidence check](vaccine-article-evidence.md) records the 27 recovered references, TB link replacements and additional clinical sources. A successful response alone does not validate a medical claim.
3. Check the Ebola species and outbreak guidance with the response team. Confirm the COVID-19 product and age-specific formulation actually supplied locally. Comirnaty is an example. Check that any foreign product label is clearly distinguished from national instructions.
4. Edit the JSON and repeat the check for each final edition. All eleven drafts meet the comprehensive editorial word range and have ten FAQs each. The diagrams are conceptual and need expert review alongside the text.
5. A content manager may submit the JSON as a draft to `POST /api/v1/admin/vaccine-content`. The existing registry accepts the nested body and stores it as JSON text. Use the authenticated admin update route for the same row. Submit additional translations as separate registry rows with language en, fr or rw. Translate the reader-visible fields including captions and table labels, retain the slug and section keys, and obtain independent medical and language review.
6. After documented clinical sign-off, record the reviewed fingerprint, public reviewer attribution and ISO review date in the REVIEWS mapping in backend/app/services/vaccine_articles.py through code review. An administrator must separately publish the exact registry edition using the existing permission and audit workflow. The review mapping is empty by design. An edit to language, version, title, summary, category or body invalidates the fingerprint. Use a new version for revisions so the original edition remains auditable.
7. For an authorised release, migrate the registry using Alembic first. The new migration permits French and prevents duplicate category, language and version combinations for articles. Downgrade requires resolving any French records first. Configure EXPO_PUBLIC_WEB_URL to share web links from mobile. Without it, sharing includes the summary and a source link.

## Public contract

- `GET /api/v1/vaxinfo/articles?language=en` returns the most recent approved version per vaccine. No paid provider is involved.
- `GET /api/v1/vaxinfo/articles/bcg?language=en` returns the complete edition or 404. No automatic medical translation or fallback is performed.
- `/vaccine-info/guide-en-bcg` is the corresponding public web route. The legacy UUID route remains available for ordinary registry entries. Structured article bodies are excluded from legacy listings to avoid exposing raw JSON.
- A new edition uses its own registry UUID for versioned reports. Its public article ID remains stable within the language and the vaccine ID remains stable across languages.

## Implementation inventory

Created under backend/app/articles with the .json extension

- tt-td, bcg, opv, dtp-hepb-hib, pcv13, rotavirus, ipv, mr, hpv, ebola, covid-19

Other new files

- backend/app/services/vaccine_articles.py
- backend/app/services/article_figures.py
- backend/migrations/versions/a132ff09bc01_article_languages.py
- frontend/components/pages/ArticleReader.js and ArticleReader.module.css
- mobile/src/screens/VaccineReader.js
- mobile/tests/vaccine-reader.test.cjs
- tests/test_vaccine_articles.py
- tools/review_vaccine_articles.py
- docs/vaccine-article-review.md

Modified files

- backend/app/api/routes/vaccine_content.py
- backend/app/models/vaccine_content.py
- backend/app/schemas/vaccine_content.py
- backend/app/services/vaccine_content.py
- frontend/components/pages/PublicPages.js
- frontend/lib/api.js
- mobile/package.json and mobile/package-lock.json
- mobile/src/api/client.js
- mobile/src/screens/OfficialVaccineInfoScreen.js, VaccineArticleDetailScreen.js and QuestionComposerScreen.js
- tests/test_openapi_documentation.py and tests/client_requests.test.cjs
- Mobile test harnesses under mobile/tests for article-reports, device-management, faq-parity, guest-alerts, guest-expert-question, guest-follow-up, guest-receipt, login-code and removal-password. The harnesses now stub the existing toast event import.

