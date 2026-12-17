# Phase 3 Model Development And Validation

**Assessment date:** 2026-11-17  
**Status:** Candidate model trained and evaluated; operational release is not approved  
**Input:** Phase 2 artifacts under `data/processed/external_vaccine_hesitancy/phase2`  
**Plan reference:** `docs/Job Description/Jovial Job Desc.pdf`, Phase 3 (Days 17-25)

## 1. Scope And Task

Phase 3 trains one primary model workflow for the provisional Phase 1 task:

> Multi-label text classification of vaccine-related annotation themes.

The model predicts associations with 11 themes. A source row labelled only
`none` is represented as having no positive theme. The model does not determine
medical truth, diagnose people, prescribe vaccination, or independently verify
misinformation.

No SHAP explanation, API endpoint, mobile response, or LLM response was added
in this phase.

## 2. Training And Validation Design

The Phase 2 split was preserved:

| Split | Rows | Use |
|---|---:|---|
| Train | 6,944 | Fit candidate models |
| Validation | 1,488 | Select the model using macro F1 |
| Test | 1,489 | Final evaluation only |

The test split was not used for model selection. After selecting the model, the
selected estimator was refit on train plus validation (8,432 rows), while the
test split remained untouched for the final metrics.

The TF-IDF preprocessing uses the Phase 2 configuration and is fitted inside
the model pipeline. The final vocabulary is therefore learned from train plus
validation only, never from test text.

## 3. Candidate Models

| Candidate | Configuration | Validation macro F1 | Validation micro F1 | Decision |
|---|---|---:|---:|---|
| One-vs-Rest Logistic Regression | `C=1.0`, balanced class weights, `liblinear`, max 2,000 iterations | 0.5497 | 0.6361 | **Selected** |
| One-vs-Rest Linear SVM | `C=1.0`, balanced class weights, max 2,000 iterations | 0.5268 | 0.6408 | Not selected |

Macro F1 was the primary selection criterion because the labels are imbalanced.
The Linear SVM has slightly higher validation micro F1 and lower Hamming loss,
but its lower macro F1 indicates weaker balance across labels. A decision tree
was not used because the approved input is a 31,939-feature sparse TF-IDF text
representation; a tree comparison would require a separate justified feature
design rather than adding a nominal model.

## 4. Final Test Results

The selected Logistic Regression pipeline was evaluated on 1,489 held-out rows:

| Metric | Test value |
|---|---:|
| Macro precision | 0.5821 |
| Macro recall | 0.5518 |
| Macro F1 | 0.5417 |
| Micro precision | 0.6160 |
| Micro recall | 0.6473 |
| Micro F1 | 0.6313 |
| Weighted F1 | 0.6349 |
| Hamming loss | 0.0801 |
| Exact-set accuracy | 0.4359 |
| Macro ROC-AUC | 0.9002 |
| Macro average precision | 0.5827 |
| Macro Brier score, diagnostic only | 0.0787 |

ROC-AUC describes ranking performance for the model scores. It is not a
calibrated confidence value. The Brier score is recorded as a diagnostic only;
no post-hoc calibration was applied and no confidence value should be shown to
users.

### Per-label test results

| Label | Precision | Recall | F1 | Positive support |
|---|---:|---:|---:|---:|
| `conspiracy` | 0.3165 | 0.3247 | 0.3205 | 77 |
| `country` | 0.4595 | 0.5667 | 0.5075 | 30 |
| `ineffective` | 0.5859 | 0.6905 | 0.6339 | 252 |
| `ingredients` | 0.6140 | 0.5385 | 0.5738 | 65 |
| `mandatory` | 0.6154 | 0.6838 | 0.6478 | 117 |
| `pharma` | 0.5600 | 0.5864 | 0.5729 | 191 |
| `political` | 0.4000 | 0.4421 | 0.4200 | 95 |
| `religious` | 1.0000 | 0.2222 | 0.3636 | 9 |
| `rushed` | 0.6118 | 0.7027 | 0.6541 | 222 |
| `side-effect` | 0.8069 | 0.7333 | 0.7684 | 570 |
| `unnecessary` | 0.4336 | 0.5794 | 0.4960 | 107 |

The `religious`, `conspiracy`, and `political` labels have limited or weak
performance. The `religious` test support is only nine rows, so its metric is
unstable and must not be generalized.

## 5. Saved Artifacts

Generated locally under `models/external_vaccine_hesitancy/phase3`:

| Artifact | Purpose |
|---|---|
| `model_pipeline.joblib` | Selected TF-IDF plus Logistic Regression pipeline |
| `model_comparison.csv` | Validation metrics for both candidates |
| `phase3_summary.json` | Machine-readable selection, fit, test, and limitation metadata |
| `test_label_metrics.csv` | Per-label held-out metrics |
| `test_confusion_matrices.csv` | One-vs-rest confusion counts |
| `test_confusion_matrices.png` | Mobile-independent diagnostic visualization |
| `test_predictions.csv` | Test record keys and true/predicted label sets, without text or source IDs |
| `model_card.md` | Intended use, metrics, limitations, and responsible-use boundary |

Model artifacts are ignored by Git because they are derived from local source
text. The source dataset hash is recorded in the summary and model card.

## 6. Validation Limitations

- This is a single fixed train/validation/test evaluation, not external
  validation or cross-dataset validation.
- The test set comes from the same local candidate distribution and does not
  establish performance for Rwanda, Kinyarwanda, another platform, or current
  vaccine discussions.
- The source provenance, license, intended population, language, and annotation
  protocol remain unresolved.
- Label themes are not clinical outcomes and are not verified truth labels.
- The model uses default decision thresholds; threshold optimization and
  post-hoc calibration were not approved or applied.
- Rare-label metrics are unstable and macro performance should be interpreted
  with the per-label table, not alone.
- No causal interpretation, medical recommendation, or automated public-health
  communication is supported.

## 7. Phase 3 Acceptance Checklist

- [x] At least one model trained on the Phase 2 text pipeline.
- [x] Two suitable sparse-text candidates compared on validation data.
- [x] Model selected using a stated criterion that considers imbalance.
- [x] Held-out test evaluation completed without using test data for selection.
- [x] Precision, recall, F1, ROC-AUC, Hamming loss, exact-set accuracy, and
  confusion counts recorded.
- [x] Per-label performance and low-support labels documented.
- [x] Saved model pipeline and model card produced.
- [x] Calibration limitation explicitly recorded; scores are not user-facing
  confidence.
- [ ] Provenance, label definitions, and intended population approved by the
  data custodian/supervisor.
- [ ] Model release and interpretation wording approved for operational users.

## 8. Gate To Phase 4

Phase 4 can use `model_pipeline.joblib` as the selected candidate for SHAP
development after the remaining approval items are confirmed. It must validate
global and local explanations against this exact model version, distinguish
feature contribution from causation, and avoid presenting low-support or
unstable labels as reliable health conclusions.
