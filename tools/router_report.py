"""Render the mobile report from the frozen evaluation."""

import json
from pathlib import Path
from statistics import mean
from html import escape

d = json.loads(Path("models/vaxinfo/validation.json").read_text(encoding="utf8"))


def table(head, rows):
    return (
        "<div><table><thead><tr>"
        + "".join(f"<th>{escape(str(h))}</th>" for h in head)
        + "</tr></thead>"
        + "".join(
            "<tr>"
            + "".join(
                f"<td>{x:.3f}</td>"
                if isinstance(x, float)
                else f"<td>{escape(str(x))}</td>"
                for x in row
            )
            + "</tr>"
            for row in rows
        )
        + "</table></div>"
    )


s = """<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>VaxInfo | Routing model card</title>
<style>body{font:16px/1.55 system-ui;color:#163450;background:#f6fafb;margin:auto;padding:5%;max-width:880px}h1,h2{line-height:1.12}h2{margin-top:2em}b,h3{color:#006d65}div{overflow:auto}table{border-collapse:collapse;background:white;width:100%;font-size:14px}td,th{text-align:right;padding:8px;border-bottom:1px solid #dde6ec;white-space:nowrap}td:first-child,th:first-child{text-align:left}th{background:#153954;color:white}article{padding:1em;background:white;border-left:4px solid #008576;margin:1em 0}i{display:block;background:#008576;height:8px;border-radius:4px}code{overflow-wrap:anywhere}summary{cursor:pointer}details{margin-top:1em}</style>
<b>VAXINFO &nbsp; / &nbsp; PHASES 3 &amp; 4 &nbsp; / &nbsp; BLOCK-ROUTER-2</b>
<h1>Which vaccine does this text refer to?</h1>
<article><b>Research use only</b><p>The model recovered the questionnaire category for 49 of 99 held-out texts. Use it for retrieval suggestions only. The training labels identify where respondents entered text. They cannot establish medical truth, safety, intent or whether a question is in scope.</p></article>
<h2>How the data changed</h2>
<p>Of 9,308 claim records, 4,829 were unflagged and had cleaned text. After case folding and punctuation and whitespace removal for matching, we excluded conflicting labels and kept the first occurrence per wording. The resulting 531 examples represent 48 retained submission IDs. Repetitive responses and later submissions are underrepresented.</p>
<p>The first of five stratified group folds formed the test set. Grouping by retained submission ID prevents direct overlap, but repeat respondents may have multiple IDs. Training excluded 28 further examples with binary character four-gram cosine similarity of at least 0.85 to test text. The same purge ran inside four training folds. Paraphrases can remain. Seed 42. Each fit learned up to 1,200 word unigrams and bigrams using sublinear TF-IDF from that fold.</p>
<h2>Validation on 404 training examples</h2>"""
s += table(
    ["Candidate", "Mean F1", "Fold 1", "Fold 2", "Fold 3", "Fold 4"],
    [
        [
            {
                "LR1": "Logistic C=1",
                "LR8": "Logistic C=8",
                "RF": "Balanced forest, 80 trees",
            }[k],
            mean(v),
            *v,
        ]
        for k, v in d["cv"].items()
    ],
)
s += """<p>Logistic regression with C=8 led on mean macro F1. Its narrow margin over the forest and wide fold variation make the ranking uncertain. Training F1 of 0.971 versus test F1 of 0.478 indicates substantial overfitting.</p><h2>Held-out performance</h2>"""
c = d["classes"]
s += table(
    ["Vaccine", "Train", "Test", "Precision", "Recall", "F1", "OvR AUC"],
    [
        [
            k,
            d["train_counts"][i],
            int(d["metrics"][k]["support"]),
            *[d["metrics"][k][m] for m in ("precision", "recall", "f1-score")],
            d["auc"][k],
        ]
        for i, k in enumerate(c)
    ]
    + [["Macro", 404, 99, 0.538194, 0.481545, d["test_f1"], mean(d["auc"].values())]],
)
s += (
    "<details><summary>Confusion matrix · rows observed, columns predicted</summary>"
    + table(["Actual", *c], [[k, *r] for k, r in zip(c, d["confusion"])])
    + "</details>"
)
s += """<p>Accuracy was 39.6% on 53 texts of ten words or fewer and 60.9% on 46 longer texts. Sparse classes and unavailable verified demographic groups limit subgroup conclusions. No independent chatbot, English or multilingual generalization estimate is available.</p><h3>Calibration</h3>"""
s += table(
    ["Score range", "Count", "Mean score", "Accuracy"],
    [
        [label, *row[1:]]
        for label, row in zip(
            ["0–<0.3", "0.3–<0.6", "0.6–<0.8", "0.8–1"], d["calibration"]
        )
    ],
)
s += """<p>Multiclass Brier score 0.740, summed over classes. Scores are poorly calibrated. Only 15 of 99 reached 0.60 and 12 were correct. This exploratory cutoff needs prospective validation. The application checks aliases first, skips empty vectors and suppresses “Other vaccine”. These figures measure the classifier alone.</p>
<h2>Global SHAP</h2><p>Mean absolute contribution across all 99 held-out texts and 12 raw class scores. Frequent ordinary words suggest the model may rely on wording patterns.</p>"""
for word, value in d["global"].items():
    s += f'<p>{escape(word)} · {value:.3f}<i style="width:{value / max(d["global"].values()):.1%}"></i></p>'
s += """<h2>Local SHAP examples</h2><p>These probes exercise the model directly, bypassing alias rules. Positive numbers raise the named class score and negative numbers lower it relative to the training mean. Absent words can contribute. Scores are in raw model units, not percentage points.</p>"""
for e in d["examples"]:
    s += (
        f"<article><b>{escape(e['query'])}</b><p>Highest scoring category · {escape(e['label'])}</p>"
        + table(
            ["Feature", "Present", "Change"],
            [
                [w, "yes" if present else "no", f"{v:+.3f}"]
                for w, v, present in e["terms"]
            ],
        )
        + f"<p>Baseline {e['baseline']:.3f} · Remaining features {e['remaining']:+.3f} · Final {e['score']:.3f}</p></article>"
    )
s += f"""<p>The generic side-effects question illustrates a spurious BCG prediction. A top rank alone is insufficient. Do not infer illness or causation. Correlated words and phrases can divide credit differently across fits. Unknown vocabulary, spelling changes and short inputs can make explanations misleading.</p>
<p>LinearExplainer used the full training background. The independent-feature formula used by the app matched the SHAP arrays across classes and texts. Maximum reconstruction error was {d["max_shap_error"]:.2g}. A repeated first example matched. Stability across retraining remains untested. The app shows up to three present terms only when the classifier supplies a route. Explicit aliases, abstentions and unavailable models receive no model explanation.</p>
<h2>Chatbot checks</h2><p>All 35 example questions reached a simulated external adapter with retrieved context. This checks dispatch only. Neither evidence relevance nor clinical accuracy was graded. Five configured adapters share the deadline. A stalled call can continue in a bounded worker after failover. API credentials, real latency, privacy approval and clinical readiness still require verification.</p>
<details><summary>Reproducibility</summary><p>Python, scikit-learn, SHAP, NumPy, pandas, joblib in order · {", ".join(d["versions"])}</p><code>SHA-256 {d["sha256"]}</code><p>See tools/import_clean_claims.py, tools/validate_router.py and tools/router_report.py. The model includes a learned vocabulary. Keep it restricted.</p></details></html>"""
Path("reports/VaxInfo-validation.html").write_text(s, encoding="utf8")
