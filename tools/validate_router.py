"""Evaluate vaccine-block routing, never medical truth."""

from pathlib import Path
import sys, json, hashlib, platform
import numpy as np, pandas as pd, sklearn, shap, joblib
from sklearn.model_selection import StratifiedGroupKFold
from sklearn.pipeline import make_pipeline
from sklearn.feature_extraction.text import TfidfVectorizer, CountVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    classification_report,
    confusion_matrix,
    f1_score,
    roc_auc_score,
)
from sklearn.preprocessing import normalize

src, out = map(Path, sys.argv[1:3])
out.mkdir(exist_ok=True, parents=True)
d = pd.read_csv(src, keep_default_na=False)
d["k"] = d.Text.str.casefold().str.replace(r"\W", "", regex=True)
u = d[
    (d.k != "") & (d.groupby("k")["Vaccine label"].transform("nunique") == 1)
].drop_duplicates("k")
x, y, g = [u[c].to_numpy() for c in ("Text", "Vaccine label", "Response ID")]
classes = np.unique(y)
# Character overlap is only used for purging, never as a fitted predictor.
m = normalize(
    CountVectorizer(analyzer="char", ngram_range=(4, 4), binary=True).fit_transform(u.k)
)
sim = (m @ m.T).toarray()


def splits(ids, n):
    for a, b in StratifiedGroupKFold(n, shuffle=True, random_state=42).split(
        x[ids], y[ids], g[ids]
    ):
        tr, te = ids[a], ids[b]
        tr = tr[sim[np.ix_(tr, te)].max(1) < 0.85]
        assert not set(g[tr]) & set(g[te]) and set(y[tr]) == set(classes)
        yield tr, te


train, test = next(splits(np.arange(len(x)), 5))
folds = list(splits(train, 4))
models = {
    "LR1": LogisticRegression(C=1, max_iter=800),
    "LR8": LogisticRegression(C=8, max_iter=800),
    "RF": RandomForestClassifier(
        n_estimators=80, random_state=42, class_weight="balanced"
    ),
}


def fit(k, ids):
    return make_pipeline(
        TfidfVectorizer(
            ngram_range=(1, 2),
            token_pattern=r"(?u)\b\w\w+\b",
            max_features=1200,
            sublinear_tf=True,
        ),
        models[k],
    ).fit(x[ids], y[ids])


def score(p, i):
    return f1_score(
        y[i], p.predict(x[i]), labels=classes, average="macro", zero_division=0
    )


cv = {k: [score(fit(k, a), b) for a, b in folds] for k in models}
best = max(cv, key=lambda k: np.mean(cv[k]))
p = fit(best, train)
prob = p.predict_proba(x[test])
pred = p.predict(x[test])
truth = y[test, None] == classes
conf = prob.max(1)
bins = []
for lo, hi in [(0, 0.3), (0.3, 0.6), (0.6, 0.8), (0.8, 1.01)]:
    mask = (conf >= lo) & (conf < hi)
    if mask.any():
        bins.append(
            [
                lo,
                int(mask.sum()),
                float(conf[mask].mean()),
                float((pred[mask] == y[test][mask]).mean()),
            ]
        )
report = dict(
    version="block-router-2",
    sha256=hashlib.sha256(src.read_bytes()).hexdigest(),
    versions=[
        platform.python_version(),
        sklearn.__version__,
        shap.__version__,
        np.__version__,
        pd.__version__,
        joblib.__version__,
    ],
    rows=len(d),
    unique=len(x),
    groups=len(set(g)),
    train=len(train),
    test=len(test),
    classes=classes.tolist(),
    train_counts=[int(sum(y[train] == c)) for c in classes],
    cv=cv,
    selected=best,
    train_f1=score(p, train),
    test_f1=score(p, test),
    metrics=classification_report(
        y[test], pred, labels=classes, output_dict=True, zero_division=0
    ),
    confusion=confusion_matrix(y[test], pred, labels=classes).tolist(),
    auc={
        c: roc_auc_score(t, s)
        for c, t, s in zip(classes, truth.T, prob.T)
        if t.any() and not t.all()
    },
    brier=float(((prob - truth) ** 2).sum(1).mean()),
    calibration=bins,
)
print(best, cv, report["test_f1"], len(test), flush=True)
vec, clf = p.steps[0][1], p.steps[1][1]
names = vec.get_feature_names_out()
z = vec.transform(x[test]).toarray()
if best == "RF":
    exp = shap.TreeExplainer(clf)
    output = prob
else:
    exp = shap.LinearExplainer(
        clf,
        shap.maskers.Independent(
            vec.transform(x[train]).toarray(), max_samples=len(train)
        ),
    )
    output = clf.decision_function(z)
    p.vax_mean_ = exp.mean
base = exp.expected_value
vals = np.concatenate(
    [exp.shap_values(batch) for batch in np.array_split(z, 10) if len(batch)]
)
err = np.max(abs(vals.sum(1) + base - output))
assert err < 1e-5 and np.allclose(vals[:1], exp.shap_values(z[:1]))
if best != "RF":
    assert np.allclose(vals, (z - p.vax_mean_)[:, :, None] * clf.coef_.T)
report["max_shap_error"] = float(err)
report["units"] = "probability" if best == "RF" else "raw class score"
importance = np.abs(vals).mean((0, 2))
report["global"] = {
    names[j]: float(importance[j]) for j in importance.argsort()[::-1][:15]
}
examples = []
for q in [
    "What is HPV vaccination?",
    "Urukingo rwa BCG",
    "What are vaccine side effects?",
]:
    a = vec.transform([q]).toarray()
    v = exp.shap_values(a)[0]
    k = int(clf.predict_proba(a)[0].argmax())
    idx = np.argsort(-abs(v[:, k]))[:5]
    examples.append(
        dict(
            query=q,
            label=classes[k],
            baseline=float(base[k]),
            score=float(base[k] + v[:, k].sum()),
            terms=[[names[j], float(v[j, k]), bool(a[0, j])] for j in idx],
            remaining=float(v[:, k].sum() - v[idx, k].sum()),
            known=bool(a.any()),
        )
    )
report["examples"] = examples
report["slices"] = {}
for label, mask in [
    ("short", np.array([len(t.split()) <= 10 for t in x[test]])),
    ("long", np.array([len(t.split()) > 10 for t in x[test]])),
    ("threshold", conf >= 0.60),
]:
    report["slices"][label] = [
        int(mask.sum()),
        float((pred[mask] == y[test][mask]).mean()) if mask.any() else None,
    ]
(out / "validation.json").write_text(json.dumps(report, indent=2), encoding="utf8")
joblib.dump(p, out / "vaccine_identification_pipeline.joblib")
