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
    rv = [r for r in s["revertExamples"] if r["subject"].lower().startswith('revert "') or r["subject"].lower().startswith("revert:")]  # code reverts only; skips ownership and docs reverts
    need = (f"{p['tfFiles']} Terraform files with {ecs} ECS resources, and {applies} workflow{'s' if applies != 1 else ''} that run Terraform. " if ecs else
            f"{p['tfFiles']} Terraform files" + (f" with {eks} EKS resources. " if eks else ". "))
    hc, ha = s["humanInfraCommits"], s["humanInfraAuthors"]
    need += (f"{hc} infrastructure commits by {ha} {'person' if ha == 1 else 'people'} since 25 August (bots excluded): each one is approved by someone who cannot see what is running." if hc else
             "Infrastructure changes are rare here, so the case rests on application review, not on deployment risk.")
    if tier == "C": need += " Honest limit: on EKS, Proofline can offer exact-commit code review only until cluster workloads are read."
    now = []
    if s["reverts"]: now.append(f"{s['reverts']} revert{'s' if s['reverts'] != 1 else ''} merged since 25 August" + (f", for example “{rv[0]['subject'][:90]}” on {rv[0]['date']}" if rv else "") + ": changes are passing review and being undone.")
    if hc >= 15: now.append(f"Infrastructure is changing fast: {hc} human-authored commits since 25 August.")
    if p["commits90d"] >= 1000: now.append(f"{p['commits90d']:,} commits by {p['authors90d']} authors in 90 days: review is a bottleneck at this volume.")
    if not now: now.append("No dated trigger found in the repository. Lower priority until one appears.")
    top = s["topInfraAuthorCommits"]
    roles = []
    if top: roles.append({"role": "Infrastructure owner (technical champion)", "evidence": f"One contributor made {top[0]} of the {hc} human infrastructure commits since 25 August 2026. Visible in the public commit log; the person's identity and remit are not confirmed, so no name is recorded."})
    roles.append({"role": "Head of engineering or CTO (budget holder)", "evidence": "Not identified. To confirm with the infrastructure owner on a first call."})
    if tier == "A": roles.append({"role": "Security reviewer", "evidence": "Will be asked to approve a read-only AWS role before any environment check. Not identified."})
    demo = (f"Recreate their latest infrastructure change in our own fork (“{ch['subject'][:80]}”) and run Proofline on it in shadow mode. Their repository is public, so this needs no access and nothing is opened against their project."
            if ch else "Recreate one of their recent merged pull requests in our own fork and run Proofline on it in shadow mode. No access is needed.")
    if tier == "A": demo += " Environment-aware checks are off for new workspaces, so showing the full product needs the founder to accept them as a design partner."
    plan = "Starter ($150 a month)" if p["authors90d"] <= 25 else "Team ($750 a month)" if p["authors90d"] <= 100 else "Business ($2,500 a month)"
    conv = (f"1. Free month on one repository, with three written success criteria agreed first. 2. Compare findings their team fixed against their current reviewer. 3. If the criteria are met, propose {plan} at list price, sized on {p['authors90d']} active authors."
            " Workspace subscriptions are not active yet, so the first purchase is credits; anything off the price list needs the founder.")
    unlock = None if tier == "A" else ("Proofline reading EKS cluster workloads. Until then the only offer is exact-commit code review, where it competes directly with general reviewers." if tier == "C" else "Environment checks proven on a runtime other than ECS, or evidence that this company runs ECS elsewhere. Today the offer would be code review only.")
    strategy = outreach = evalPlan = None
    if tier == "A":
        trigger = (f"their {s['reverts']} recent revert{'s' if s['reverts'] != 1 else ''}" if s["reverts"] else f"the pace of infrastructure change ({hc} commits since late August)" if hc else "their published ECS deployment path")
        strategy = [f"Lead with {trigger}, not with the product.", f"Enter through the infrastructure owner: the person who would install a GitHub App and read the first findings." if top else "Enter through whoever maintains this repository; no active infrastructure author was seen in the last 90 days.",
                    "Offer a shadow run on one repository: findings are advisory, nothing blocks a merge, access is read-only.", "Ask the founder first whether this account can be a design partner, because environment-aware checks are off for new workspaces."]
        subj = f"{p['company']}: a second pair of eyes on {('“' + ch['subject'][:60] + '”') if ch else 'your ECS deploys'}"
        body = [f"Hi,", f"I read {repo} at {s['head'][:7]}. " + (f"Your Terraform declares {ecs} ECS resources" + (f" and {applies} workflow{'s' if applies != 1 else ''} run Terraform from GitHub Actions." if applies else ".")),
                (f"Since late August {s['reverts']} change{'s were' if s['reverts'] != 1 else ' was'} merged and then reverted. " if s["reverts"] else "") + (f"In the same period {hc} infrastructure changes went in." if hc else ""),
                "Proofline reviews a pull request at its exact commit and, for design partners, against a read-only snapshot of what is running. I would like to show you what it says about one of your own merged changes, run in our fork so nothing touches your repository.",
                "Would 20 minutes next week be useful? If it finds nothing you did not already know, that is the answer.", "[Your name]"]
        outreach = {"to": "Infrastructure owner", "subject": subj, "body": "\n\n".join(x for x in body if x), "status": "Draft. Not sent. No address has been looked up."}
        evalPlan = [f"Before any call: recreate {'“' + ch['subject'][:70] + '”' if ch else 'one recent merged change'} in our fork and run Proofline on it. Share the raw review, whatever it says.",
                    "Week 1: free month on this one repository, advisory only. Agree three written criteria with the infrastructure owner.",
                    "Suggested criteria: (1) at least one finding the team fixes that their current review missed; (2) fewer than one in five findings dismissed as noise; (3) first review inside a day of installing.",
                    "Week 2 to 3: export what each reviewer found and what the team fixed, and import it under Prove → Imported results.",
                    "Week 4: review against the criteria with the budget holder. A criterion that is blocked stays blocked in the report."]
    brief = {
        "why": ([f"{ecs} ECS resources"] if ecs else [f"{eks} EKS resources"] if eks else [f"{p['tfFiles']} Terraform files"]) + ([f"{applies} Terraform workflow{'s' if applies != 1 else ''} in CI"] if applies else []) + ([f"{hc} infra changes by {ha} {'person' if ha == 1 else 'people'} in 90 days"] if hc else ["Infra rarely changes"]),
        "now": ([f"{s['reverts']} revert{'s' if s['reverts'] != 1 else ''} since late August"] if s["reverts"] else []) + ([f"{p['commits90d']:,} commits in 90 days"] if p["commits90d"] >= 1000 else []) or ["No dated trigger"],
        "who": [r["role"].split(" (")[0] for r in roles],
        "show": "Run Proofline on their latest infra change, in our fork." if ch else "Run Proofline on a recent merged change, in our fork.",
        "convert": ["Free month, one repository", "Three written criteria", plan + ", list price"],
    }
    signal = "Changes are being reverted" if s["reverts"] >= 2 else "Infrastructure changing fast" if hc >= 15 else "One recent revert" if s["reverts"] else "No recent trigger"
    score = (40 if tier == "A" else 20 if tier == "B" else 5) + min(30, s["humanInfraCommits"]) + min(15, s["reverts"] * 3) + (15 if p["commits90d"] >= 1000 else 5 if p["commits90d"] >= 100 else 0)
    out.append({"id": pid, "company": p["company"], "website": p["website"], "segment": p["segment"], "repo": repo, "repoUrl": url, "tier": tier, "fit": fit, "score": score, "signal": signal,
        "facts": {"tfFiles": p["tfFiles"], "ecs": ecs, "eks": eks, "applyWorkflows": applies, "commits90d": p["commits90d"], "authors90d": p["authors90d"], "infraCommits": s["humanInfraCommits"], "infraAuthors": s["humanInfraAuthors"], "botInfraCommits": s["botInfraCommits"], "reverts": s["reverts"], "scannedAt": p["observedAt"], "logReadAt": s["readAt"], "headSha": s["head"]},
        "brief": brief, "why": need, "whyNow": now, "roles": roles, "group": "today" if tier == "A" else "future", "unlock": unlock, "strategy": strategy, "outreach": outreach, "evalPlan": evalPlan,
        "demo": demo, "demoChange": {"subject": ch["subject"], "url": chUrl} if ch else None, "convert": conv,
        "benchmarked": repo in ("fleetdm/fleet",),
        "evidence": [{"label": "Repository", "url": url}, {"label": "Commit history since 25 Aug", "url": f"{url}/commits?since=2026-08-25"}] + [{"label": f"Revert {r['sha']}", "url": f"{url}/commit/{r['sha']}"} for r in rv],
        "reproduce": f"git clone --filter=blob:none --shallow-since=2026-08-25 {url} && git log --since=2026-08-25 --oneline -- '*.tf' '*.tfvars' '*.hcl' | wc -l"})
out.sort(key=lambda o: -o["score"])
json.dump({"builtAt": "2026-12-03", "scoreRule": "40 if ECS on AWS (20 other AWS or none, 5 EKS) + human-authored infrastructure commits since 25 August (max 30) + 3 per revert (max 15) + 15 if over 1,000 commits in 90 days (5 if over 100)", "items": out}, open("data/opportunities.json", "w"), indent=1)
print(len(out), [(o["company"], o["tier"], o["score"]) for o in out[:8]])
