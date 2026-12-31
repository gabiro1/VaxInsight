# Authoritative VaxInfo data

`VaxInfo_Dataset/` is the active data package for the question-answering flow.
It was copied from the cleaned dataset supplied for the VaxInfo project. The
application reads medical evidence from `03_MEDICAL_KNOWLEDGE/` and uses the
cleaned questionnaire files for routing and training diagnostics.

The participant narratives are not treated as medical evidence. They are kept
for research, language, and question-routing purposes only. Every answer shown
to a user must remain source-grounded and should not be treated as a diagnosis.

The trained artifacts are in `models/vaxinfo/` and are reproducible with:

```powershell
.venv\Scripts\python.exe tools\train_vaxinfo_models.py
```
