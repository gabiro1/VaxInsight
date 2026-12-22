"""Exact interventional linear SHAP, checked against shap.LinearExplainer in training."""

import numpy as np


def routing_note(model, text, label, language):
    if model is None or not hasattr(model, "vax_mean_"):
        return ""
    vec, clf = model[0], model[1]
    row = vec.transform([text]).toarray()[0]
    k = int(clf.predict_proba([row])[0].argmax())
    if clf.classes_[k] != label or not row.any():
        return ""
    values = (row - model.vax_mean_) * clf.coef_[k]
    base = clf.intercept_[k] + model.vax_mean_ @ clf.coef_[k]
    if not np.isclose(base + values.sum(), clf.decision_function([row])[0, k]):
        return ""
    names = vec.get_feature_names_out()
    ids = [i for i in np.argsort(-abs(values)) if row[i] and abs(values[i]) >= 0.005][
        :3
    ]
    if not ids:
        return ""
    terms = ", ".join(f"{names[i]} {values[i]:+.2f}" for i in ids)
    rule = {
        "rw": "Amagambo yazamuye (+) cyangwa yagabanyije (-) amanota yo guhitamo icyiciro. Si gihamya y’impamvu y’indwara.",
        "fr": "Ces mots augmentent (+) ou baissent (-) le score de classement. Aucun lien causal.",
    }.get(
        language,
        "These words raised (+) or lowered (-) the routing score. They do not establish medical facts or causes.",
    )
    return f"SHAP · {label} · {terms}. {rule}"
