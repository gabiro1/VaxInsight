# Phase 4 Explainability And Validation

**Assessment date:** 2026-11-17  
**Status:** Candidate SHAP module implemented and validated; user-facing release is not approved  
**Model:** `phase3-v1` selected Logistic Regression pipeline  
**Plan reference:** `docs/Job Description/Jovial Job Desc.pdf`, Phase 4 (Days 26-32)

## 1. Scope And Explanation Contract

Phase 4 explains the exact Phase 3 model. It does not retrain the model, change
predictions, establish causal relationships, verify medical claims, or expose
explanations through the API or mobile application.

The module uses `shap.LinearExplainer` separately for each of the 11 binary
One-vs-Rest Logistic Regression estimators. Because the model is linear over
TF-IDF features, each SHAP value is a contribution in that label estimator's
**log-odds score space**:

```text
base log-odds + feature contributions = model decision log-odds
```

The output language is intentionally limited to “increases model score” or
“decreases model score.” It must not say that a feature caused a belief,
established misinformation, or proves a medical claim.

Run the workflow with:

```text
python tools/phase4_explainability.py \
  --phase2-dir data/processed/external_vaccine_hesitancy/phase2 \
  --phase3-dir models/external_vaccine_hesitancy/phase3 \
  --output-dir models/external_vaccine_hesitancy/phase4
```

## 2. Explanation Samples

The generated run uses deterministic, bounded samples to avoid materializing
SHAP values for all 1,489 test rows and 37,561 features at once:

| Explanation | Population | Rows |
|---|---|---:|
| Background | Train plus validation | 64 |
| Global | Held-out test split | 128 |
| Local | Held-out test record `row-00000003` | 1 |

The local example predicted the `side-effect` theme. The top local features for
that label included `death`, `illness`, and `astrazeneca` as positive model-score
contributions, while `company` and `astrazeneca is` contributed in the opposite
direction. These are model associations for one text, not health conclusions.

## 3. Validation Results

| Check | Result |
|---|---:|
| Feature names match model coefficients | Yes |
| Model feature count | 37,561 |
| Global rows checked | 128 |
| Local rows checked | 1 |
| Prediction/sign consistency | Yes |
| Maximum additivity error | `3.55e-15` |
| Mean additivity error | `1.84e-16` |

For every explained label and row, the sum of the SHAP contributions plus the
base log-odds matched the original Logistic Regression decision score within
floating-point precision. The predicted positive/negative direction also
matched the model's decision threshold.

## 4. Global Explanation Output

Global importance is calculated as mean absolute SHAP value across the 128
held-out test examples for each label. The output retains direction through a
separate mean SHAP value, while the rank is based on mean absolute contribution.

The current global output includes generic terms such as `i`, `after`, `not`,
and URL fragments such as `https t`. This is an important model-quality finding,
not evidence that those terms have public-health meaning. Stop-word policy,
URL handling, tokenization, and language-specific review should be evaluated
before any explanation is shown to an end user.

## 5. Generated Artifacts

Generated locally under `models/external_vaccine_hesitancy/phase4`:

| Artifact | Purpose |
|---|---|
| `global_explanation.json` | Mobile-friendly global feature summaries per label |
| `local_explanation.json` | Mobile-friendly local contributions for one record, without raw text |
| `global_feature_importance.csv` | Ranked mean absolute and mean signed SHAP values |
| `local_feature_contributions.csv` | Ranked local feature contributions and directions |
| `explanation_validation.json` | Feature alignment, additivity, and prediction consistency checks |
| `global_shap_importance.png` | Global diagnostic chart |
| `local_shap_contributions.png` | Local diagnostic chart |
| `phase4_summary.json` | Machine-readable run metadata and limitations |

The local JSON contains a hash of the input text and a local row key, but not
the raw text or original source ID. The CSV and chart artifacts contain feature
tokens and therefore remain restricted research artifacts.

## 6. Plain-Language Safety Rules

- Say: “This feature increased the model's score for the `side-effect` label.”
- Say: “This explanation describes associations learned from the labelled data.”
- Do not say: “This feature caused the claim” or “This proves the claim is false.”
- Do not describe a model score as medical certainty or calibrated confidence.
- Do not show raw feature tokens to community users without privacy and language
  review.
- Escalate low-support or unstable labels to a qualified reviewer rather than
  presenting a confident explanation.

## 7. Phase 4 Limitations

- Global explanations summarize 128 test rows, not the entire population.
- SHAP feature contributions are not causal explanations.
- The model score is not calibrated confidence.
- Generic words, URL fragments, and platform artifacts appear among important
  features and may reduce interpretability.
- The dataset's source, language, annotation quality, and intended population
  remain unresolved.
- Labels with low test support can have unstable local and global explanations.
- No human, public-health, or linguist review has yet approved explanation
  wording or visibility.

## 8. Phase 4 Acceptance Checklist

- [x] SHAP integrated with the selected model pipeline.
- [x] Global explanations generated for all 11 model labels.
- [x] Local explanation generated for an individual held-out record.
- [x] Feature names and contribution directions validated.
- [x] SHAP additivity checked against model decision scores.
- [x] Mobile-friendly JSON and visualization artifacts generated.
- [x] Plain-language association-versus-causation rules documented.
- [x] Explanation instability, privacy, tokenization, and calibration limits
  documented.
- [ ] Qualified public-health and language reviewers approve the wording and
  permitted explanation exposure.

## 9. Gate To Phase 5

Phase 5 may expose only the validated explanation contract after access control,
privacy filtering, error handling, and reviewer approval are defined. The API
must not return raw IDs, raw source text, unreviewed feature tokens, or
uncalibrated scores by default. It must identify the model version and clearly
separate model association from verified health information and human judgment.
