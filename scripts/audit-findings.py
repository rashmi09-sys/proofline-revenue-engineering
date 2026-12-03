"""Joins the per-finding verdicts (data/benchmark/verdicts.json) with the raw reviews and writes data/benchmark/audit.json plus rates.
Verdicts are AI-assisted: Claude read each finding beside the cited code at the reviewed commit. They are not independently verified."""
import json, glob, re
V = json.load(open("data/benchmark/verdicts.json"))
B = json.load(open("data/benchmark/benchmark.json"))
HIT = {r["raw"].split("discussion_r")[-1] for r in B["results"] if r["outcome"] == "hit"}
SHARED = [("4787423759", "4787548958"), ("4787436367", "4787517050"), ("4787453292", "4787520845"), ("4787453924", "4787591911")]
shared = {a: b for a, b in SHARED} | {b: a for a, b in SHARED}
def title(b):
    b = re.sub(r"<!--.*?-->", "", b, flags=re.S); m = re.search(r"\*\*([^*]{12,160})\*\*(?!\s*·)", b.replace("** ", "**")) ; t = re.search(r"·\s*([^\n*]{12,140}?)(?: The | In | `|\n|$)", b)
    return (m.group(1) if m and "Warning" not in m.group(1) and "Minor" not in m.group(1) and "Major" not in m.group(1) else (t.group(1) if t else b[:100])).strip(" .*")
items = []
for f in sorted(glob.glob("data/benchmark/raw/*.json")):
    d = json.load(open(f))
    for c in d["reviewComments"]:
        rid = "proofline" if c["user"].startswith("proofline") else "coderabbit"; i = str(c["id"])
        if i in HIT: v, why = "known defect", "Names the defect the maintainers later fixed. Checked against the fix description."
        else: v, why = V[i]
        items.append({"id": i, "case": d["case"], "reviewer": rid, "url": c["html_url"], "file": c["path"], "line": c.get("line") or c.get("original_line"), "title": title(c["body"]), "verdict": v, "reason": why, "sharedWith": shared.get(i)})
def rate(rid):
    xs = [x for x in items if x["reviewer"] == rid]; n = len(xs); c = lambda *v: sum(x["verdict"] in v for x in xs)
    valid = [x for x in xs if x["verdict"] in ("known defect", "actionable", "minor")]
    res = [r for r in B["results"] if r["reviewer"] == rid]
    return {"findings": n, "knownDefect": c("known defect"), "actionable": c("actionable"), "minor": c("minor"), "falsePositive": c("false positive"), "duplicate": c("duplicate"), "uncertain": c("uncertain"),
            "validUnique": sum(1 for x in valid if not x["sharedWith"]), "validShared": sum(1 for x in valid if x["sharedWith"]),
            "casesReviewed": sum(r["outcome"] != "none" for r in res), "casesAttempted": len(res), "knownDefectsFound": sum(r["outcome"] == "hit" for r in res)}
out = {"auditedAt": "2026-12-03", "basis": "AI-assisted assessment. Claude read every finding beside the code it cites, at the reviewed commit, and recorded a verdict and a reason. No human engineer or project maintainer has confirmed these verdicts. Only the known-defect column rests on independent evidence: the maintainers' own fixes.",
       "verdicts": {"known defect": "Names the defect the maintainers later fixed", "actionable": "A real defect in the code read, worth fixing", "minor": "Correct but small: an edge case, a test gap or a documentation point", "false positive": "Contradicted by the code or the project's toolchain", "duplicate": "Repeats another finding in the same review", "uncertain": "Could not be confirmed or refuted from the code read"},
       "rates": {r: rate(r) for r in ("proofline", "coderabbit")}, "items": items}
json.dump(out, open("data/benchmark/audit.json", "w"), indent=1)
for r, x in out["rates"].items(): print(r, x)
