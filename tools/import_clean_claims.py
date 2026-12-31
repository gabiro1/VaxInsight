import json, csv, sys, unicodedata
from pathlib import Path

p = Path(sys.argv[1])


def read(f):
    return list(csv.DictReader(f.open(encoding="utf-8-sig")))


orig = read(p / "data/Previous/02_CLEANED_DATA/vaccine_claims.csv")
labels = {x["Claim ID"]: x for x in orig}
rows = []
for line in (
    (p / "data/processed/phase12final/claim_review.jsonl")
    .read_text(encoding="utf8")
    .splitlines()
):
    c = json.loads(line)
    x = labels[c["id"]]
    assert int(x["Source row"]) == int(c["cell"][1:7])
    if c["text"] and not c["flags"]:
        assert unicodedata.normalize("NFC", x["Claim text"].strip()) == c["text"]
        rows.append([c["id"], x["Response ID"], x["Vaccine"], c["text"]])
print(len(rows), len(set(x[1] for x in rows)), len(set(x[3] for x in rows)))
for f, header in [
    (
        "02_CLEANED_DATA/vaccine_claims.csv",
        ["Claim ID", "Response ID", "Vaccine", "Claim text"],
    ),
    (
        "05_ML_DATASETS/vaccine_identification.csv",
        ["Example ID", "Response ID", "Vaccine label", "Text"],
    ),
]:
    (Path("work/clean_stage") / f).parent.mkdir(parents=True, exist_ok=True)
    with (Path("work/clean_stage") / f).open("w", encoding="utf8", newline="") as out:
        w = csv.writer(out)
        w.writerow(header)
        w.writerows(rows)
