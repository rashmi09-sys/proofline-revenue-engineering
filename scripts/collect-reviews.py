"""Stores every bot comment, review and inline comment on the benchmark pull requests, unedited.
Usage: python3 scripts/collect-reviews.py   (reads public GitHub API; no token needed for public forks)"""
import json, urllib.request, datetime, collections
PRS = {"langfuse-15160": ("langfuse", 1), "langfuse-15124": ("langfuse", 2), "langfuse-14717": ("langfuse", 3), "fleet-55651": ("fleet", 1), "fleet-57039": ("fleet", 2), "onyx-18305": ("onyx", 1), "onyx-18125": ("onyx", 2)}
def get(url):
    out, page = [], 1
    while True:
        with urllib.request.urlopen(urllib.request.Request(f"{url}?per_page=100&page={page}", headers={"User-Agent": "bench"}), timeout=60) as r: d = json.load(r)
        out += d; page += 1
        if len(d) < 100: return out
summary = {}
for cid, (repo, n) in PRS.items():
    base = f"https://api.github.com/repos/rashmi09-sys/{repo}"
    raw = {"case": cid, "pullRequest": f"https://github.com/rashmi09-sys/{repo}/pull/{n}", "collectedAt": datetime.datetime.now(datetime.UTC).isoformat(timespec="seconds").replace("+00:00", "Z"),
           "issueComments": get(f"{base}/issues/{n}/comments"), "reviews": get(f"{base}/pulls/{n}/reviews"), "reviewComments": get(f"{base}/pulls/{n}/comments")}
    head = json.load(urllib.request.urlopen(urllib.request.Request(f"{base}/pulls/{n}", headers={"User-Agent": "bench"}), timeout=60))["head"]["sha"]
    runs = json.load(urllib.request.urlopen(urllib.request.Request(f"{base}/commits/{head}/check-runs", headers={"User-Agent": "bench"}), timeout=60)).get("check_runs", [])
    raw["headSha"] = head
    raw["checkRuns"] = [{"app": c["app"]["slug"], "status": c["status"], "conclusion": c["conclusion"], "title": c["output"].get("title"), "completed_at": c.get("completed_at"), "details_url": c.get("details_url")} for c in runs]
    keep = lambda x: {k: x.get(k) for k in ("id", "html_url", "created_at", "updated_at", "submitted_at", "body", "path", "line", "original_line", "state", "commit_id") if k in x} | {"user": x["user"]["login"]}
    for k in ("issueComments", "reviews", "reviewComments"): raw[k] = [keep(x) for x in raw[k]]
    json.dump(raw, open(f"data/benchmark/raw/{cid}.json", "w"), indent=1)
    c = collections.Counter()
    for k in ("issueComments", "reviews", "reviewComments"):
        for x in raw[k]: c[(x["user"], k)] += 1
    summary[cid] = {f"{u}:{k}": v for (u, k), v in sorted(c.items())}
    print(cid, summary[cid])
