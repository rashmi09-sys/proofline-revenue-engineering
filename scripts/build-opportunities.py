"""Builds data/opportunities.json from two files of observed facts:
data/prospects.json (repository scan, 2026-11-29) and data/prospect-signals.json (git log, 2026-12-03).
Every sentence below is assembled from those facts; nothing about a company is written by hand."""
import json
P = {p["id"]: p for p in json.load(open("data/prospects.json"))}
S = json.load(open("data/prospect-signals.json"))
out = []
for pid, s in S.items():
    p = P[pid]; fam = dict(p["awsFamilies"]); repo = p["repo"]; url = f"https://github.com/{repo}"
    ecs, eks, aws = fam.get("ecs", 0), fam.get("eks", 0), sum(fam.values())
    applies = p["workflowsTerraform"]
    if ecs and applies: tier, fit = "A", "Documented path: ECS on AWS, Terraform run from GitHub Actions"
    elif ecs: tier, fit = "A", "ECS on AWS; no Terraform workflow seen in this repository"
    elif eks: tier, fit = "C", "AWS on EKS: cluster workloads are not read by Proofline today"
    elif aws: tier, fit = "B", "AWS, other runtime: code review today, environment checks unproven"
    else: tier, fit = "B", "No AWS in this repository's Terraform: code review only"
    ch = p["recentTfChanges"][0] if p["recentTfChanges"] else None
    chUrl = (f"{url}/pull/{ch['pr']}" if ch and ch.get("pr") else f"{url}/commit/{ch['sha']}") if ch else ""
    rv = s["revertExamples"]
    need = (f"{p['tfFiles']} Terraform files with {ecs} ECS resources, and {applies} workflow{'s' if applies != 1 else ''} that run Terraform. " if ecs else
            f"{p['tfFiles']} Terraform files" + (f" with {eks} EKS resources. " if eks else ". "))
    hc, ha = s["humanInfraCommits"], s["humanInfraAuthors"]
    need += (f"{hc} infrastructure commits by {ha} {'person' if ha == 1 else 'people'} since 25 August (bots excluded): each one is approved by someone who cannot see what is running." if hc else
             "Infrastructure changes are rare here, so the case rests on application review, not on deployment risk.")
    if tier == "C": need += " Honest limit: on EKS, Proofline can offer exact-commit code review only until cluster workloads are read."
    now = []
    if s["reverts"]: now.append(f"{s['reverts']} revert{'s' if s['reverts'] != 1 else ''} merged since 25 August, most recently “{rv[0]['subject'][:90]}” on {rv[0]['date']}: changes are passing review and being undone.")
    if hc >= 15: now.append(f"Infrastructure is changing fast: {hc} human-authored commits since 25 August.")
    if p["commits90d"] >= 1000: now.append(f"{p['commits90d']:,} commits by {p['authors90d']} authors in 90 days: review is a bottleneck at this volume.")
    if not now: now.append("No dated trigger found in the repository. Lower priority until one appears.")
    who = s["infraAuthors"]
    champion = [{"name": a["name"], "evidence": f"{a['commits']} infrastructure commit{'s' if a['commits'] != 1 else ''} since 25 August 2026", "url": f"{url}/commits?author=&since=2026-08-25"} for a in who]
    demo = (f"Recreate their latest infrastructure change in our own fork (“{ch['subject'][:80]}”) and run Proofline on it in shadow mode. Their repository is public, so this needs no access and nothing is opened against their project."
            if ch else "Recreate one of their recent merged pull requests in our own fork and run Proofline on it in shadow mode. No access is needed.")
    if tier == "A": demo += " Environment-aware checks are off for new workspaces, so showing the full product needs the founder to accept them as a design partner."
    plan = "Starter ($150 a month)" if p["authors90d"] <= 25 else "Team ($750 a month)" if p["authors90d"] <= 100 else "Business ($2,500 a month)"
    conv = (f"1. Free month on one repository, with three written success criteria agreed first. 2. Compare findings their team fixed against their current reviewer. 3. If the criteria are met, propose {plan} at list price, sized on {p['authors90d']} active authors."
            " Workspace subscriptions are not active yet, so the first purchase is credits; anything off the price list needs the founder.")
    score = (40 if tier == "A" else 20 if tier == "B" else 5) + min(30, s["humanInfraCommits"]) + min(15, s["reverts"] * 3) + (15 if p["commits90d"] >= 1000 else 5 if p["commits90d"] >= 100 else 0)
    out.append({"id": pid, "company": p["company"], "website": p["website"], "segment": p["segment"], "repo": repo, "repoUrl": url, "tier": tier, "fit": fit, "score": score,
        "facts": {"tfFiles": p["tfFiles"], "ecs": ecs, "eks": eks, "applyWorkflows": applies, "commits90d": p["commits90d"], "authors90d": p["authors90d"], "infraCommits": s["humanInfraCommits"], "infraAuthors": s["humanInfraAuthors"], "botInfraCommits": s["botInfraCommits"], "reverts": s["reverts"], "scannedAt": p["observedAt"], "logReadAt": s["readAt"], "headSha": s["head"]},
        "why": need, "whyNow": now, "champions": champion, "buyer": "Not verified. The person who signs for engineering tools has not been identified; ask the infrastructure owner.",
        "demo": demo, "demoChange": {"subject": ch["subject"], "url": chUrl} if ch else None, "convert": conv,
        "evidence": [{"label": "Repository", "url": url}, {"label": "Commit history since 25 Aug", "url": f"{url}/commits?since=2026-08-25"}] + [{"label": f"Revert {r['sha']}", "url": f"{url}/commit/{r['sha']}"} for r in rv],
        "reproduce": f"git clone --filter=blob:none --shallow-since=2026-08-25 {url} && git log --since=2026-08-25 --pretty='%an' -- '*.tf' '*.tfvars' '*.hcl' | sort | uniq -c | sort -rn"})
out.sort(key=lambda o: -o["score"])
json.dump({"builtAt": "2026-12-03", "scoreRule": "40 if ECS on AWS (20 other AWS or none, 5 EKS) + human-authored infrastructure commits since 25 August (max 30) + 3 per revert (max 15) + 15 if over 1,000 commits in 90 days (5 if over 100)", "items": out}, open("data/opportunities.json", "w"), indent=1)
print(len(out), [(o["company"], o["tier"], o["score"]) for o in out[:8]])
