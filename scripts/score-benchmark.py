"""Scores the stored raw reviews against the maintainers' fixes and writes results into data/benchmark/benchmark.json.
Counts (findings, duplicates) are computed from the raw files. Whether a finding names the known defect is a human
judgement, recorded below with the finding's link so anyone can check it. Other findings are NOT judged yet."""
import json, glob
B = json.load(open("data/benchmark/benchmark.json"))
BOTS = {"prooflinedev[bot]": "proofline", "coderabbitai[bot]": "coderabbit", "greptile-apps[bot]": "greptile"}
# (case, reviewer) -> link to the finding that names the defect the maintainers fixed, and why it counts.
HITS = {("onyx-18125", "proofline"): ("https://github.com/rashmi09-sys/onyx/pull/2#discussion_r4787453230", "Says the provider is sent auto while decoding still disables text tool-call recovery, so a tool-call payload becomes the final answer. That is the defect the maintainers' fix describes.")}
NOTES = {("fleet-55651", "proofline"): "Related but not a hit: one finding says a late 401 can sign out a newly signed-in user (https://github.com/rashmi09-sys/fleet/pull/1#discussion_r4787415635). It names the same handler but not the MFA token replay the maintainers fixed.",
         ("langfuse-14717", "coderabbit"): "The review reported that some of its tools did not complete."}
results = []
for f in sorted(glob.glob("data/benchmark/raw/*.json")):
    d = json.load(open(f)); cid = d["case"]
    for login, rid in BOTS.items():
        inline = [c for c in d["reviewComments"] if c["user"] == login]
        reviews = [r for r in d["reviews"] if r["user"] == login]
        run = next((c for c in d.get("checkRuns", []) if c["app"] == {"proofline": "prooflinedev", "coderabbit": "coderabbitai", "greptile": "greptile-apps"}[rid] and c["status"] == "completed" and c["conclusion"] == "success"), None)
        if not reviews and not inline and run:
            results.append({"caseId": cid, "reviewer": rid, "outcome": "miss", "findings": 0, "duplicates": 0, "ranAt": run["completed_at"], "raw": d["pullRequest"] + "/checks", "rawFile": f, "note": f"Its check run reported: {run['title']}. It posted no comments."})
            continue
        if not reviews and not inline: 
            if any(c["user"] == login for c in d["issueComments"]) or rid != "greptile":
                results.append({"caseId": cid, "reviewer": rid, "outcome": "none", "findings": 0, "duplicates": 0, "ranAt": d["collectedAt"], "raw": d["pullRequest"], "rawFile": f, "note": "No review had been posted when the raw output was collected."})
            continue
        seen, dup = set(), 0
        for c in inline:
            k = (c.get("path"), c.get("line") or c.get("original_line")); dup += k in seen; seen.add(k)
        hit = HITS.get((cid, rid))
        results.append({"caseId": cid, "reviewer": rid, "outcome": "hit" if hit else "miss", "findings": len(inline), "duplicates": dup, "ranAt": (reviews or inline)[0].get("submitted_at") or inline[0]["created_at"],
                        "raw": hit[0] if hit else d["pullRequest"], "rawFile": f, "note": hit[1] if hit else NOTES.get((cid, rid), "")})
B["results"] = results; B["updatedAt"] = "2026-12-03"
tested = {r["reviewer"] for r in results if r["outcome"] != "none"}
for r in B["reviewers"]:
    if r["id"] in tested: r["status"] = "tested"; r["why"] = "Installed on the three forks through its free route and run on the same pull requests, default settings"
B["reviewers"][2]["why"] = "Its GitHub App is installed on the three forks, but set-up inside Greptile's own dashboard was never finished (it still asks to connect a code provider), so it reviewed nothing"
B["judged"] = "Two things, on different footing. Whether a finding names the defect the maintainers later fixed is checked against their fix. Every other finding has an AI-assisted verdict from reading the cited code; none of those has been confirmed by a human engineer or a maintainer."
SHORT = {"langfuse-15160": "Keyboard shortcut crashes on some key events", "langfuse-15124": "API response change breaks open clients", "langfuse-14717": "Access check hides newly written traces", "fleet-55651": "Login handler signs users out during MFA", "fleet-57039": "Removed Android apps are not uninstalled", "onyx-18305": "Chat naming uses the wrong model", "onyx-18125": "Tool call returned as the final answer"}
for c in B["cases"]:
    c["short"] = SHORT[c["id"]]
    c["pullRequest"] = next(json.load(open(f))["pullRequest"] for f in glob.glob("data/benchmark/raw/*.json") if json.load(open(f))["case"] == c["id"])
    if c["id"] == "onyx-18125":
        c["defect"] = "Providers that cannot take tool_choice=none get auto on the last step, but decoding still treats it as none: a tool call written as text becomes the final answer and the tool never runs."
        note = " The one-line description was corrected on 3 December after reading the full fix description; the case, its commits and its answer key did not change."
        c["validation"] = c["validation"].replace(note, "") + note
json.dump(B, open("data/benchmark/benchmark.json", "w"), indent=1)
for rid in ("proofline", "coderabbit", "greptile"):
    rs = [r for r in results if r["reviewer"] == rid]
    print(rid, {o: sum(r["outcome"] == o for r in rs) for o in ("hit", "miss", "none")}, "findings", sum(r["findings"] for r in rs), "dups", sum(r["duplicates"] for r in rs))
