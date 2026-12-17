# Scope Alignment: Rwanda Vaccine Narrative Research

For the current private human-question and narrative fact-check routes added after this report, see [the parity matrix](../mobile-private-workflow-parity.md) and [acceptance runbook](../mobile/android-postgres-acceptance.md).

## Supervisor-confirmed product flow

The CHW submits a community vaccine-related narrative. The narrative is stored
as a private research record and assigned to a Health Expert. The Health Expert
reviews the evidence and writes an approved public message. Only that approved
message is published to the mobile app. The original narrative, CHW identity,
internal notes, and evidence remain outside the public feed.

In this project, a CHW post means a report of a community concern, belief,
question, experience, or information need related to vaccination. It is not a
Health Expert answer and it must not appear as public health guidance before
review.

## Changes made to align the implementation

- Added narrative language, topic, and source-context metadata.
- Added Health Expert `public_message` review content and publication status.
- Added `GET /api/v1/narratives/published`, which returns a sanitized published
  projection only.
- Added the mobile `ApprovedNarratives` screen and placed it in Resources.
- Made an approved public message required for evidence-supported review
  outcomes before publication.
- Removed question entry, question review, and question tabs from the primary
  mobile navigation.
- Kept the old question APIs and screens in the repository as compatibility
  code, but documented them as legacy and removed them from the active journey.

## What is still missing from the research aim

The application is not yet an NLP/ML/XAI research system. The following must
remain explicit future work until the authoritative dataset and approvals are
available:

1. Dataset provenance, consent, data dictionary, and Rwanda/Kinyarwanda quality
   assessment.
2. Approved NLP/ML task and labels, such as narrative topic, attitude, trust,
   misinformation-related signal, or behavioral-intention category.
3. Preprocessing and leakage-controlled train/validation/test pipeline.
4. Trained model and evaluation metrics appropriate to the approved task.
5. SHAP or another model-linked explanation contract with uncertainty and
   limitation wording.
6. Human/language/public-health validation of model outputs and explanations.
7. Evaluation of knowledge, trust, behavioral intention, usability, safety, and
   reviewer agreement in Rwanda.

The current human-review workflow is therefore the safe product foundation for
the research aim, not evidence that the ML/XAI portion is complete.
