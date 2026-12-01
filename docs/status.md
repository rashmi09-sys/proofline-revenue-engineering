# Status: complete, simulated, blocked

Built 1 December 2026 by a candidate for Proofline's Founding GTM Lead role. Not a Proofline product; not reviewed or endorsed by Proofline.

## Complete and tested

| Workspace | What works |
|---|---|
| Mission control | Seven questions answered from workspace records; four funnel measures kept apart; unavailable where there is no data |
| Market thesis | Four segments, fourteen fields each, every item tagged by basis; ranked with reasons; verdict and evidence fields persist |
| Experiments | Ten experiments, thresholds fixed in advance; a recommendation appears only for a concluded experiment with a result and a sample |
| Customer missions | Fleet, Onyx and Mattermost from verified repository evidence; create a mission; lenses; unknowns, assumptions, next action and log persist |
| Proof-of-value lab | Five scenarios; split and unified diff; dependency map; snapshot; run, apply fix, rerun; append-only run history; attach to a room |
| Integration clinic | Eleven reproducible cases in three classes; change setup and retest; history; customer draft; engineering case |
| Decision rooms | Criteria in three groups with four states; blockers, objections, evidence; report that separates demonstrated from unresolved |
| Trust center | Selectable data-flow map; documented scopes and limits with sources; open question register |
| Commercial desk | Published plans and prices; ROI on customer inputs only; packaging requests gated on founder approval; proposal |
| Adoption | Nine-stage journey; five explainable rules; interventions; expansion hypothesis |
| Feedback loop | Capture, cluster, prioritise by commercial impact; engineering issue; linked pull requests |
| Playbook | Twenty-one milestones over 30, 60 and 90 days with measures, evidence, gates and dependencies |
| Founder room | Facts, hypotheses, recommendations, decisions; decision register with outcomes and review dates; weekly log |
| Platform | Validated mutations, audit history, write rate limit, optional access key, live and demo environments, guided walkthrough |

## Real

- Three missions: repository contents, workflow files, commit and author counts, pull requests, all at recorded commits.
- Every statement about Proofline, from 29 sources read on 1 December 2026.
- Pull request #75: open, one commit, no reviews. Described as submitted, not accepted.

## Simulated, and labelled wherever it appears

- **The lab.** Repository, commits, environment snapshot and findings are fixtures. It is not Proofline and not Kian.
- **Clinic output.** Reconstructed from documentation.
- **The demo environment.** One account and its evaluation, commercial case and adoption; four organisations; two experiment results.

## Blocked or not done

| Item | Why | What it needs |
|---|---|---|
| Real CLI or SDK in the lab | No token; a review request spends credits | A token from a consenting organisation, and your say-so |
| Registrations, retained, paying | Need Proofline's console analytics | Access |
| Customer conversations, contacts, incidents, headcount | None held or researched | Week one |
| Hosted persistence | Supabase backend tested against a mock only | A Supabase project and two variables |
| Deployment | Publishing a URL is your call | `vercel deploy` |
| External pull request for the new contribution | You asked that none be opened without permission | Your go-ahead |
| Founder posts on X and LinkedIn, YouTube demos | Not read; only proofline.sh and GitHub were | A browser pass over those |
| Python SDK, Chrome extension, MCP server repositories | Listed, not inspected | Time |

## Where this falls short of the brief

- **"Use browser access" for QA.** Research used your browser for the design pass. Testing ran in headless Chrome in the build workspace, because your browser cannot reach it.
- **"Integrate the real Proofline CLI or SDK."** Not done; see above. The lab is the labelled fallback you allowed.
- **"Authorized sandbox."** The lab uses deterministic local fixtures, not a cloud sandbox.
- **"Collaborative" decision rooms.** One shared workspace, no per-user identity or presence. The audit log records what changed and when, not who.
- **"Access boundaries."** One shared access key, not roles.
- **"Persistent database."** Local file by default. The durable path exists and is unproven against a live project.
- **Clustering of feedback** is by hand: the operator picks the cluster. Nothing groups items automatically.
- **Competitor comparison pages.** I read the index and the CodeRabbit page, not the other eighteen.
- **Not everything was looked at by eye.** See `test-results.md`.
- **Whether this differs enough from your Olostep application** I cannot judge: I have not seen it. The information architecture, data model and every screen here were written new for this version; the previous one is on the `backup/revenue-os-v1` branch.
