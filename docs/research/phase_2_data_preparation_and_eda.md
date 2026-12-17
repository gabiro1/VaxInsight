# Phase 2 Data Preparation And Exploratory Analysis

**Assessment date:** 2026-11-17  
**Status:** Candidate preparation complete; authoritative data-use approval remains pending  
**Input:** `data/raw/external_vaccine_hesitancy/labelled_x/combined.csv`  
**Plan reference:** `docs/Job Description/Jovial Job Desc.pdf`, Phase 2 (Days 8-16)

## 1. Scope

Phase 2 converts the Phase 1 candidate into a reproducible local analytical
dataset. The raw CSV remains unchanged. The workflow does not train a model,
make a misinformation or medical determination, call an LLM, or expose data
through the API.

Run the workflow with:

```text
python tools/phase2_preparation.py --output-dir data/processed/external_vaccine_hesitancy/phase2
```

The generated directory is ignored by Git because it contains copied social
media text and derived analytical artifacts. The source file is also ignored
and is identified by its SHA-256 in the artifacts.

## 2. Preparation Result

| Check | Result |
|---|---:|
| Input records | 9,921 |
| Kept records | 9,921 |
| Rejected records | 0 |
| Text rows changed by NFKC/whitespace normalization | 84 |
| Label rows canonicalized | 0 |
| Duplicate normalized text rows after preparation | 0 |
| Text-length outliers | 1 review flag; not removed |
| Source SHA-256 | `3b4a06258217687398f323fc59a18e575f559ee73f67b1a6c22082105dc7f2a6` |

The input contains no row that currently violates the Phase 2 validation rules.
The one long-text row is retained and flagged because length alone is not a
defensible reason to discard natural-language content.

## 3. Cleaning Rules

### Text

- Apply Unicode NFKC normalization.
- Collapse repeated whitespace and trim the result.
- Reject empty text after normalization.
- Reject the Unicode replacement character (`U+FFFD`) as a likely decoding
  problem.
- Preserve URLs, mentions, hashtags, punctuation, casing in the stored cleaned
  text, and emoji. Their value and privacy impact require a later model and
  safety review rather than an untested deletion rule.

The stored `text_clean` value is the analytical text. The raw source remains the
only copy of the original representation.

### Labels

The source `labels` value is parsed as a whitespace-delimited set and reordered
into a fixed schema:

```text
conspiracy, country, ineffective, ingredients, mandatory, none,
pharma, political, religious, rushed, side-effect, unnecessary
```

The 11 theme labels used as model targets are:

```text
conspiracy, country, ineffective, ingredients, mandatory, pharma,
political, religious, rushed, side-effect, unnecessary
```

`none` is treated as a mutually exclusive no-theme sentinel. A row labelled
only `none` has `label_none=1` and all 11 model-theme columns set to zero. A
row containing `none` with another label is rejected. Unknown, duplicate, blank,
or malformed labels are rejected and recorded in the quality log.

### Identifiers and lineage

- The original `ID` field is never written to the cleaned analytical dataset.
- `record_key` is a local row key and is not a source identifier.
- `lineage.csv` contains the row key, source row number, source ID SHA-256,
  source file SHA-256, status, and rejection reason.
- The ID hash is pseudonymous, not anonymized. The lineage file remains
  access-controlled and must not be sent to an API, mobile client, or LLM.

### Duplicates and conflicts

- Duplicate source IDs after their first occurrence are rejected.
- Duplicate normalized text-plus-label records after their first occurrence are
  rejected.
- The same normalized text with conflicting labels is rejected rather than
  silently selecting one annotation.
- No such duplicates or conflicts were found in the current candidate.
- Near-duplicate detection is not claimed; semantic similarity requires a
  separate, validated procedure and must not be used to delete records silently.

## 4. Exploratory Data Analysis

### Text distribution

| Statistic | Value |
|---|---:|
| Minimum characters | 29 |
| First quartile | 163 |
| Median | 235 |
| Mean | 221.70 |
| Third quartile | 284 |
| Maximum | 885 |
| IQR upper review bound | 465.5 |

The output includes `figures/text_length_distribution.png`. The outlier rule is
an inspection flag only; it does not assert that a long post is invalid.

### Label distribution

Counts include rows carrying a label in a multi-label set. They are not mutually
exclusive class counts.

| Theme | Rows | Rate |
|---|---:|---:|
| `side-effect` | 3,804 | 38.34% |
| `ineffective` | 1,672 | 16.85% |
| `rushed` | 1,474 | 14.86% |
| `pharma` | 1,271 | 12.81% |
| `mandatory` | 783 | 7.89% |
| `unnecessary` | 720 | 7.26% |
| `political` | 625 | 6.30% |
| `conspiracy` | 487 | 4.91% |
| `ingredients` | 435 | 4.38% |
| `country` | 200 | 2.02% |
| `religious` | 64 | 0.65% |

There are 629 `none` sentinel rows. The minority `religious` theme and the
multi-label structure must be handled with label-wise metrics in Phase 3; an
accuracy score over a single 144-class target would be misleading.

The output includes `label_distribution.csv`,
`label_cooccurrence.csv`, `split_label_distribution.csv`, and
`figures/label_distribution.png`.

### Time, ranges, and language

- No timestamp or collection-date field exists in the candidate, so a
  chronological split and temporal trend analysis are unavailable.
- The candidate has no numeric or categorical measurement fields requiring
  numeric range validation, imputation, scaling, or one-hot encoding.
- No language field or trusted language metadata exists. Language detection is
  intentionally not inferred from text alone; source language and population
  remain open data-governance decisions.
- URLs, mentions, hashtags, and non-BMP Unicode were observed in Phase 1 and
  remain in the stored text pending a Phase 3 ablation/privacy decision.

## 5. Leakage-Aware Split Specification

The prepared records are split deterministically using `random_state=42`:

| Split | Rows | Approximate share |
|---|---:|---:|
| Train | 6,944 | 70.0% |
| Validation | 1,488 | 15.0% |
| Test | 1,489 | 15.0% |

There is no timestamp, so chronological splitting is not possible. Exact
normalized label combinations occurring at least five times are used as
stratification strata. Rarer combinations are grouped into a deterministic
rare stratum because forcing each sparse combination into every split would be
unstable. All normalized text values are unique after preparation, so an exact
text record cannot appear in more than one split.

The split assignment is stored in `cleaned_dataset.csv`. The split must be
recomputed if the source hash, cleaning rules, random seed, or label schema
changes.

## 6. Reusable Preprocessing Pipeline

`text_preprocessing.joblib` is a scikit-learn pipeline fitted on the training
split only. It contains:

- `TfidfVectorizer`
- lowercase conversion at vectorization time
- Unicode accent stripping at vectorization time
- unigram and bigram features
- `min_df=2`
- `max_df=0.99`
- sublinear term frequency

The current training vocabulary contains 31,939 features. The pipeline is not a
trained classifier; it only ensures that future training and inference use the
same text transformation. No target labels are used when fitting the TF-IDF
vocabulary.

## 7. Generated Artifacts

| Artifact | Purpose |
|---|---|
| `cleaned_dataset.csv` | Clean text, normalized labels, fixed binary theme columns, sentinel flag, review flag, and split assignment |
| `rejected_records.csv` | Rejected row keys, source row numbers, ID hashes, labels, lengths, and reasons; empty for this input |
| `lineage.csv` | Access-controlled pseudonymous lineage and source integrity metadata |
| `transformation_log.json` | Rules, source hash, counts, normalization changes, and outlier bounds |
| `phase2_summary.json` | Machine-readable Phase 2 result and limitations |
| `label_schema.json` | Fixed label order and `none` sentinel semantics |
| `label_distribution.csv` | Per-theme counts and rates |
| `label_cooccurrence.csv` | Pairwise theme co-occurrence counts |
| `split_label_distribution.csv` | Label counts by train, validation, and test split |
| `figures/*.png` | Text-length and label-distribution charts |
| `text_preprocessing.joblib` | Training-fitted reusable TF-IDF pipeline |

## 8. Verification

The Phase 2 unit and integration tests cover:

- Unicode and whitespace normalization without source mutation.
- Valid, canonical, and invalid label parsing.
- `none` sentinel encoding.
- Rejection and transformation logging.
- Source ID exclusion from analytical features.
- Deterministic, disjoint split assignment.
- Artifact generation and loading of the train-fitted preprocessing pipeline.

The actual candidate run was verified with 9,921 kept rows, zero rejected rows,
three disjoint splits, and a loadable 31,939-feature TF-IDF pipeline.

## 9. Phase 2 Limitations And Gate To Phase 3

Phase 2 does not resolve the remaining governance blockers:

- The source, license, consent/legal basis, collection period, and data owner
  are still not documented in the local package.
- Label definitions and annotator protocol remain unconfirmed.
- The dataset's language and representativeness for the intended population are
  unknown.
- No personal-information removal or language validation has been performed.
- No model, performance metric, confidence estimate, or explanation exists.

Phase 3 may proceed as a controlled prototype only after the supervisor/data
custodian confirms the candidate source, label meanings, intended population,
and permitted use. Phase 3 will compare an appropriate multi-label baseline,
evaluate label-wise performance on the held-out test split, inspect imbalance
and calibration where supported, and document limitations. It must not present
annotation themes as medical truth or a verified misinformation verdict.
