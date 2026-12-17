# Phase 1 Requirements And Dataset Assessment

**Assessment date:** 2026-11-17  
**Status:** Candidate assessment complete; authoritative dataset and research-use approval remain pending  
**Plan reference:** `docs/Job Description/Jovial Job Desc.pdf`, Phase 1 (Days 1-7)

## 1. Purpose And Boundary

Phase 1 establishes what the application may analyse and what the locally
available external files actually contain. This phase is deliberately
non-destructive. It does not clean records, merge datasets, train a model,
generate SHAP values, or make a medical or misinformation determination.

The assessment was run with:

```text
python tools/phase1_assessment.py
```

The source files under `data/raw/` are ignored by Git and remain local inputs.
The assessment utility reads the candidate CSV and does not rewrite it.

## 2. Evidence And Dataset Inventory

The local package is named `external_vaccine_hesitancy`, but it contains three
different data products. They must not be silently merged because they have
different schemas, labels, and missing information.

| Local file | Records | Fields | What it contains | Phase 1 decision |
|---|---:|---:|---|---|
| `data/raw/external_vaccine_hesitancy/labelled_x/combined.csv` | 9,921 | 3 | Social-media text, source record ID, and one or more annotation theme labels | **Primary candidate** because it contains both input text and labels |
| `data/raw/external_vaccine_hesitancy/labelled_x/combined.json` | 9,921 | 4 | Parallel token-level annotation representation for the same IDs | Supporting annotation artifact; not a second training table |
| `data/raw/external_vaccine_hesitancy/stance_annotation/VaccineHesitancy_train_v2.csv` | 2,790 | 11 | Two annotator stance fields and annotation metadata; usable text is absent | Not usable alone for text modelling |
| `data/raw/external_vaccine_hesitancy/stance_annotation/VaccineHesitancy_test.csv` | 431 | 11 | Two annotator stance fields and annotation metadata; usable text is absent | Not usable alone for text modelling |
| `data/raw/external_vaccine_hesitancy/antivax/VaxMisinfoData.csv` | 15,073 | 2 | Source record ID and binary `is_misinfo` label | Not usable for text modelling without the missing text table |

The CSV and JSON annotation artifacts have all 9,921 IDs in common and their
label keys match in the local copy. This is an integrity check between two
representations of the same candidate records, not proof of the original
dataset's provenance or annotation validity.

### File integrity identifiers

These hashes identify the local inputs assessed on the assessment date:

| File | Size (bytes) | SHA-256 |
|---|---:|---|
| `labelled_x/combined.csv` | 2,580,668 | `3b4a06258217687398f323fc59a18e575f559ee73f67b1a6c22082105dc7f2a6` |
| `labelled_x/combined.json` | 19,879,970 | `7a6767ba6b3a8b29a468a254a1368141326468248f5950f431f59802918f0c91` |
| `stance_annotation/VaccineHesitancy_train_v2.csv` | 176,520 | `6077b9bb37d0baac517558b2247333c9cb104655c60cd610fca857a6bcaa4d54` |
| `stance_annotation/VaccineHesitancy_test.csv` | 33,544 | `48960c4bc6a474cbc5e60f3a904f7d6b0e80fbbef6d8d3d5411247c401b32250` |
| `antivax/VaxMisinfoData.csv` | 346,694 | `8ffc9a434f94fd2032979e285965ed28ad7b31e2e62debba791dc6c0b646127a` |

The files do not contain the source URL, collection period, license, consent
or legal basis, sampling method, annotation instructions, annotator
qualifications, or data-owner contact. Those are required before the candidate
can be called the authoritative Deliverable 1 dataset.

## 3. Candidate Dataset Assessment

### 3.1 Shape And Quality

The primary candidate has 9,921 rows and three columns. The local inspection
found:

| Check | Finding |
|---|---:|
| Missing values in `ID`, `text`, or `labels` | 0 |
| Duplicate complete rows | 0 |
| Duplicate `ID` values | 0 |
| Empty text rows | 0 |
| Empty label rows | 0 |
| Text length minimum / median / mean / maximum | 29 / 235 / 221.68 / 885 characters |
| Rows containing URLs | 3,000 |
| Rows containing `@` mentions | 6,242 |
| Rows containing hashtags | 1,513 |
| Rows containing non-BMP Unicode characters such as emoji | 853 |
| Replacement-character rows (`�`) | 0 |

These are structural findings only. A complete language, bot, duplicate-content,
sampling-bias, toxicity, and annotation-quality assessment belongs in Phase 2
after the source package is approved.

### 3.2 Label Structure

`labels` is a space-delimited set of annotation tags, not a single ordered
class. It has 144 exact combinations built from 12 atomic values:

```text
conspiracy, country, ineffective, ingredients, mandatory, none,
pharma, political, religious, rushed, side-effect, unnecessary
```

| Label structure | Count |
|---|---:|
| Rows with exactly one label | 7,947 |
| Rows with multiple labels | 1,974 |
| Rows labelled only `none` | 629 |
| Rows containing `none` plus another label | 0 |

Atomic tag counts are:

| Atomic tag | Rows |
|---|---:|
| `side-effect` | 3,804 |
| `ineffective` | 1,672 |
| `rushed` | 1,474 |
| `pharma` | 1,271 |
| `mandatory` | 783 |
| `unnecessary` | 720 |
| `none` | 629 |
| `political` | 625 |
| `conspiracy` | 487 |
| `ingredients` | 435 |
| `country` | 200 |
| `religious` | 64 |

The most frequent exact combinations are `side-effect` (2,887 rows),
`ineffective` (1,205), `rushed` (776), `pharma` (743), and `none` (629).
The 144-way exact-class formulation would create many sparse classes: 80 exact
combinations occur five times or fewer. Phase 2 must therefore preserve the
multi-label nature of the annotations unless a domain-approved simplification
is documented.

## 4. Data Dictionary

| Field | Observed type | Meaning | Allowed values / range | Missing convention | Analytical handling |
|---|---|---|---|---|---|
| `ID` | String | Source social-media record identifier; the local CSV appends `t` to the numeric-looking ID | 9,921 unique values; 19 or 20 characters in the local copy | No missing values observed | Keep only in an access-controlled lineage table; exclude from features, prompts, API responses, and logs |
| `text` | String | Vaccine-related social-media text | 29-885 characters in the local copy; URL, mention, hashtag, emoji, and non-English content may occur | No missing values observed; empty text is invalid | Candidate model input after Phase 2 text-quality and language review; do not publish raw text by default |
| `labels` | String/set | Annotation theme(s) assigned to the text | 144 serialized combinations from the 12 atomic tags listed above | No missing values observed; blank is invalid | Parse into a multi-label binary representation only in Phase 2 after label semantics are approved |

The local files do not define the label meanings beyond their names. In
particular, `side-effect`, `ineffective`, `mandatory`, and the other tags must
not be reworded as clinical facts or used to establish whether a claim is true.

## 5. Proposed Analytical Use Case

### Provisional primary task

**Multi-label text classification of vaccine-related social-media annotation
themes.** Given an approved text input, the model may estimate which of the
12 annotation themes are associated with that text, with calibrated
uncertainty and a clear statement that the output reflects the training
annotations rather than medical truth.

### Why this task is the only defensible candidate from the local files

- `combined.csv` contains the required pair of model input (`text`) and target
  annotation (`labels`).
- The stance files contain stance labels but no tweet text, and their train
  file has sparse second-annotator fields; they cannot support a text model
  without another approved source table.
- `VaxMisinfoData.csv` contains a binary label but no text, so it cannot support
  a binary text classifier by itself.
- The candidate labels are themes/annotations. They do not prove that a post is
  misinformation, do not diagnose a person, and do not support vaccination
  prescriptions.

This is a **provisional target**, not a supervisor-confirmed target. The target
becomes agreed only after the data custodian or supervisor confirms the source,
label definitions, annotation protocol, permitted use, and intended population.

### Explicitly out of scope for this phase

- Combining the candidate text table with the stance or binary-label tables by
  ID without a documented source relationship.
- Treating `labels` as a 144-class single-label problem.
- Calling a predicted theme a medical fact, misinformation verdict, diagnosis,
  or recommended action.
- Adding an LLM merely because the eventual product should answer users. An LLM
  response layer requires a separate privacy, source-grounding, safety, and
  approval decision. A deterministic, model-linked response is the safer first
  interface after the model exists.

## 6. Intended Users And Information Needs

The current application already has authenticated accounts and provisional
`administrator`, `chw`, and `reviewer` roles. Those role names do not by
themselves authorize dataset access.

| User / stakeholder | Phase 1 need | Access boundary |
|---|---|---|
| Data steward / research lead | Verify provenance, integrity, permissions, and dataset lineage | May access raw files under the approved data-management policy |
| Authorized researcher / reviewer | See aggregate dataset quality and model results | No raw IDs or raw text unless explicitly approved and necessary |
| CHW or community user | Receive understandable, qualified analysis only if the use case is approved | No raw dataset access; no unreviewed health advice |
| Administrator | Operate accounts and audit controls | Account administration must not imply research-data access |
| Public-health and language reviewers | Validate labels, wording, language fit, and safety | Governance/review access only as approved; not automatic application access |

## 7. Phase 1 Functional Requirements

These requirements refine the existing dataset requirements in
`docs/requirements/requirements_specification.md` without claiming that later
phases are implemented.

| ID | Requirement | Priority | Acceptance condition |
|---|---|---|---|
| P1-FR-001 | Record the candidate file path, byte size, SHA-256, row count, schema, and assessment date | Must | This report and the reproducible assessment utility agree on the local candidate |
| P1-FR-002 | Keep raw external files unchanged and separate from generated analytical data | Must | The assessment reads the source; it does not overwrite or merge it |
| P1-FR-003 | Maintain a field-level data dictionary including privacy handling and missing-value conventions | Must | The dictionary above covers every candidate field |
| P1-FR-004 | Select one primary task only after checking the actual target structure | Must | The provisional multi-label theme task is recorded with its evidence and blockers |
| P1-FR-005 | Require provenance, ownership, license/legal basis, consent where applicable, annotation protocol, and permitted use before modelling | Must | A named data custodian/supervisor confirms the dataset package |
| P1-FR-006 | Prevent identifiers and raw sensitive text from entering mobile responses, logs, or LLM prompts by default | Must | Phase 2-5 contracts explicitly exclude those fields unless separately approved |
| P1-FR-007 | Distinguish model associations from verified public-health information and human review | Must | All future result and explanation contracts carry a responsible-use notice |
| P1-FR-008 | Preserve an approval record for the target, label semantics, languages, and evaluation population | Must | The supervisor decision register is updated before Phase 2 begins |

## 8. Initial System Design

```text
Local raw candidate files (data steward only)
                |
      Phase 1 manifest and approval gate
                |
Phase 2 reproducible cleaning and multi-label preprocessing
                |
       Phase 3 model training and validation
                |
       Phase 4 SHAP/global-local explanations
                |
       Phase 5 authenticated FastAPI contracts
                |
      Existing authorized mobile application
                |
      Qualified user with responsible-use notice
```

### Component responsibilities

| Component | Responsibility | Phase |
|---|---|---|
| Raw data boundary | Preserve downloaded files, permissions, hashes, and restricted access | 1 |
| Assessment utility | Read-only schema, missingness, duplicate, text, and label-structure checks | 1 |
| Data-preparation pipeline | Document text normalization, label parsing, exclusions, split strategy, and lineage | 2 |
| Model pipeline | Train and validate one approved multi-label task; save preprocessing and model together | 3 |
| Explanation module | Generate model-linked global and local contributions only after validation | 4 |
| FastAPI analytical routes | Expose aggregate summary, validated analysis input, output metadata, and limitations | 5 |
| Mobile client | Present authorized summaries and qualified analysis; never expose raw IDs by default | 6 |
| Human review/governance | Approve wording, language, safety, release, and escalation behavior | All phases |

The existing authentication and authorization foundation remains the entry point
for protected future analytical routes. No Phase 1 change grants any existing
role access to raw research files.

## 9. Privacy, Security, Ethics, And Performance Requirements

- Treat social-media IDs as personal or pseudonymous data until the data
  custodian confirms otherwise.
- Do not commit raw external files to the repository, duplicate them into the
  application database, or send them to a third-party LLM by default.
- Apply data minimization: model input should be separated from lineage IDs,
  and API responses should return only the fields needed for the approved user
  purpose.
- Keep raw text, IDs, prompts, and model inputs out of ordinary request logs.
- Require HTTPS and the existing server-side authentication and authorization
  controls for future analytical routes.
- Record provenance, data owner, permitted use, retention, withdrawal/deletion
  behavior, and incident contacts before operational use.
- Obtain ethics or institutional review where the dataset, participant records,
  or intended evaluation requires it.
- Do not state a numerical response-time target until the deployment device,
  network, dataset size, and supervisor-approved acceptance threshold are known.

## 10. Risks And Open Decisions

| Risk / open decision | Current evidence | Gate |
|---|---|---|
| Candidate source and license are unknown | Only local file paths and hashes are available | Data custodian supplies source and permitted-use record |
| Label semantics and annotation quality are unknown | 12 atomic names and 144 combinations are observable | Supervisor/annotator supplies codebook and quality procedure |
| Dataset may not represent Rwanda, Kinyarwanda, or the intended users | No language, geography, sampling, or collection metadata is present | Approve population and representation limits |
| IDs may identify social-media accounts | Stable source IDs are present | Confirm privacy classification and retention/deletion policy |
| Exact labels are sparse | 80 of 144 combinations occur five times or fewer | Use multi-label evaluation or a documented target simplification; do not use an arbitrary 144-class model |
| User asks for an LLM answer | No approved LLM scope or source-grounding policy exists | Record a separate LLM decision; keep model output qualified and human-reviewed |

## 11. Phase 1 Acceptance Checklist

- [x] Candidate dataset files and schemas inventoried.
- [x] Candidate record counts, field types, missingness, duplicates, and label
  structure assessed.
- [x] Candidate data dictionary recorded.
- [x] Intended users and information needs bounded.
- [x] One evidence-based provisional analytical task identified.
- [x] Initial system design and security boundary recorded.
- [ ] Data owner, provenance, license/legal basis, consent, and permitted use
  confirmed.
- [ ] Label definitions, annotation protocol, source language, population, and
  evaluation purpose approved.
- [ ] Supervisor decision register updated with named approver and evidence.

## 12. Gate To Phase 2

Phase 2 may begin only when the project owner/data custodian confirms:

1. `labelled_x/combined.csv` is the authoritative input, or supplies a different
   authoritative file and its complete metadata package.
2. The `labels` field is approved as the target and its 12 atomic categories are
   defined.
3. The intended population, language scope, permitted use, and privacy/retention
   rules are documented.
4. It is acceptable to proceed with multi-label text classification rather than
   binary misinformation detection or stance classification.

Until those decisions are recorded, Phase 1 is complete as an assessment but the
dataset remains a **candidate**, and no cleaning or model training should start.
