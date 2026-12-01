# Transparency report

Built on 29 November 2026 as a candidate demonstration for the Founding GTM Lead role at Proofline. Not affiliated with or endorsed by Proofline.

## Completed and tested

| Area | State | How it was checked |
|---|---|---|
| Command center | Eight linked metrics, four-figure funnel, forecast chart, stage table, ranked actions | Every link fetched; metric to filtered view clicked through |
| Account discovery | 26 real organisations, search, three filters, four sorts, CSV | Scripted in a browser, including the empty state |
| Account workspace | Evidence, changes, hypotheses, objections, score, pipeline, pricing and committee panels; contacts persist | Scripted; validation, reload and removal |
| Evaluation engine | Inspect, select change, questions, criteria, readiness, impact, report, deep links | Scripted on a real recorded diff and on the fixture; three error states |
| Outreach studio | Seven message types, edit, approval queue | All seven generated; approval flow; absence of any send route confirmed |
| Pipeline | Nine stages, drawer, notes, history, owner, plan, due date, risk flags, weighted value | Scripted; persistence checked through the API after each change |
| Customers | Onboarding, health, time to first value, renewal risk, expansion, feedback | Scripted |
| First 30 days | 15 milestones with status, progress, owner, dependencies | Scripted, including reload |
| Founder brief | Daily and weekly; reads live workspace state | Logged feedback shown to reach the brief |
| Persistence | File storage, serialised writes | Unit test with concurrent writes; reload checks in the browser |
| Responsive layout | No page-level horizontal overflow at 390 px on all ten routes; mobile menu; stage change by selector | Scripted |

Totals: 37 of 37 automated tests, 112 of 112 browser checks. Detail in `test-results.md`.

## Real data

- **Prospects.** Each repository was cloned and read at a recorded commit. File counts, declared resources, workflow files, commit and author counts, and the diffs of recent Terraform changes are exact. Five pull request links were opened and matched.
- **Proofline facts.** Product capabilities and limits, the ideal customer description, list prices, the customer list and the public API paths were read from proofline.sh and the prooflinedev/cli repository the same day.
- **PR #75.** Confirmed as an open pull request on prooflinedev/cli, "Add review filters and update related commands in CLI".

## Simulated, and labelled as such on screen

- Ten deals named Sample account 01 to 10, in the stages from Outreach ready onward.
- Four customers, and therefore MRR, activation, health, renewal and expansion.
- Six seeded evaluations on a synthetic repository.
- Stage probabilities (2% to 65%): my assumptions.
- The evaluation "questions": a local pattern-matching adapter, not Proofline. It says so on the page and in every exported report.
- Outreach text: deterministic templates over dataset fields.

## Inferred

- Fit score and tier. Formula in `src/lib/scoring.ts`, shown per account.
- Pain hypotheses, from which resource families a repository declares.
- "What the repository is" (own infrastructure, platform modules, customer deployment module, and so on): my reading of the directory layout. The outreach templates say when this could not be told from outside.

## Blocked or not done

| Item | Why | What it would take |
|---|---|---|
| Successful live GitHub read | The build sandbox's request was refused (401). The fallback to snapshot worked and is tested | Deploy, turn demo mode off, inspect one repository |
| Proofline API integration | No token; requesting reviews would spend an organisation's credits | A scoped read token from a consenting organisation |
| Supabase | No project | Create a project, run the schema, set two variables |
| LLM analysis | No provider key | Set `ANTHROPIC_API_KEY`. Until then "grounded analysis" is rule-based, not model-based |
| Vercel deployment | Deploying publishes a public URL, which I left for you to decide | `vercel deploy` with the included config |
| Hiring, incidents, team growth, headcount | Not verifiable from the repositories, and not researched | Job boards and status pages per account; an enrichment source for headcount |
| Named decision-makers | None looked up | Public sources per account; the contact form requires a source URL |
| Reuse of an existing GTM engine | No such code was in the workspace | Share the repository and I can port the pieces that fit |
| Physical drag test, Firefox, Safari | Only scripted drag events in Chrome | A manual pass |
| Quote and order-form workflow | Out of scope for the first version | |

## Where the brief was not met

- "Real prospect discovery engine" is a batch scan whose output ships with the app, not a search that finds new companies at runtime. The candidate list came from my own knowledge of organisations with public Terraform and was then verified by cloning; I tried 128 repositories and kept 26; the rest had no Terraform, no usable signal, or did not exist.
- The ideal customer is a company whose **own** production runs on AWS through Terraform. Only 5 of the 26 publish what looks like their own infrastructure. The others publish modules for customers, reference architectures or examples. They are evidence of AWS and Terraform competence, not of a deployment path, and some (DFDS, PBS, Vy, Camunda) are probably outside the 20 to 150 engineer range Proofline describes.
- Signals for hiring, incidents and team growth are absent.
- Supabase, server-side LLM analysis and the Proofline integration exist as code with mocked tests, not as working integrations.
- The three-hour timebox was spent on one complete journey (discover, open account, plan evaluation, draft outreach, move through pipeline, onboard) and breadth across the nine areas; depth per area is uneven.
