# Revenue Engineering for Proofline

**From production risk to repeatable revenue.** An unofficial workspace built by a candidate for Proofline's Founding GTM Lead role, to show what I would do after being hired. It is not a Proofline product and has not been reviewed or endorsed by Proofline.

Read `docs/status.md` first: it lists what is complete, simulated and blocked, and where this falls short of the brief.

## Run

```bash
npm install
npm run dev      # http://localhost:3000, opens on a three-minute walkthrough
npm test         # 62 app tests and 7 contribution tests
cp .env.example .env.local   # optional: every variable has a safe default
npm run build && npm start
```

Node 20 or later. No environment variables are required.

## Workspaces

| Group | Route | Purpose |
|---|---|---|
| Operate | `/` | Mission control: what needs a decision today, four separate measures |
| | `/founder` | Weekly operating review and decision register |
| | `/playbook` | Days 1 to 90 |
| Understand | `/thesis` | Market segments, ranked, with evidence for and against |
| | `/experiments` | Sales-learning register |
| | `/missions` | Customer missions built from verified evidence |
| Prove | `/lab` | **Proof-of-value lab**: pull request to production impact, runnable |
| | `/clinic` | Integration troubleshooting, reproducible |
| | `/rooms` | Evaluation decision rooms |
| | `/trust` | Security and technical assurance |
| Convert | `/desk` | Business case, pricing, proposal, approvals |
| | `/adoption` | Journey after signature |
| | `/loop` | Customer evidence to product priorities |
| | `/sources` | Sources, coverage matrix, audit history |

## Architecture

```
data/prospects.json           26 public repositories, scanned 29 Nov 2026 (kept from v1)
data/missions-observed.json   Workflows and resources read from three of them
src/lib/
  types.ts                    Missions, evidence, rooms, criteria, lab runs, cases, deals,
                              adoption, experiments, feedback, decisions
  lab.ts                      Five scenarios, rule-based evaluators, LCS line diff
  clinic.ts                   Eleven cases, each a deterministic function of its setup
  thesis.ts trust.ts playbook.ts jd.ts sources.ts missions.ts tour.ts   Content, each item tagged with its basis
  rules.ts                    Adoption flags, experiment call, room standing, readiness, ROI, measures
  reports.ts                  Evaluation report, proposal, engineering issue
  reducer.ts                  Every state change: one validated, pure function, with audit entry
  seed.ts                     The live workspace and the demo environment
  guard.ts                    Access key and write rate limit
  store/                      Local file and Supabase backends
src/app/api/                  state, mutate, reset, lab/run, unlock
src/app/*                     One page per workspace
src/components/               shell (sidebar, command palette), kit (drawer, tabs, tooltip, ring),
                              graph (dependency graph), diff, ui, db (state and persistence)
supabase/schema.sql           The one table used by the hosted backend
contrib/ci-summary/           A small tested addition for the Proofline CLI, as a local patch
tests/                        Vitest
```

**Evidence is the unit.** Nearly every statement is an `Ev`: text, a basis (documented, observed, customer-stated, inferred, proposed, simulated) and a link. The interface renders the basis beside the text, so real, simulated, inferred and proposed material cannot be confused.

**Two environments in one database.** `live` holds only documented, observed and proposed records; the reducer refuses a simulated record there. `demo` holds a simulated account end to end. The switch is at the top of the sidebar and the demo environment carries a hatched banner. A decision room has a status; only an active room counts as an evaluation.

**State.** A typed mutation goes to `applyMutation`, which validates collections, nested lists, enum values, immutable fields and length, and appends an audit entry. The browser applies it optimistically; the server applies the same function and persists. A stale server response never overwrites newer local input.

**The lab is a simulator.** Every result and stored run carries the engine label "LOCAL SIMULATOR (not Proofline, not Kian)". Evaluators parse the fixture files and the fixture snapshot, so editing either changes the result. Runs are append-only, as Proofline's own reruns are.

**Storage.** A JSON file locally. For a hosted deployment set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` and run `supabase/schema.sql`; the sidebar footer says when storage is not durable.

**Safety.** No send endpoint exists. The Proofline client only reads and is unused without a token. Nothing writes to a third party. Set `REVENG_ACCESS_KEY` to lock the API.

## Interface

A console layout: left sidebar grouped Operate, Understand, Prove, Convert; Ctrl or ⌘ K opens a command palette over workspaces, accounts, lab scenarios, clinic cases and product priorities. Each page has one line of purpose and one primary action. Detail lives in drawers, tabs and tooltips; every statement keeps its basis label and source link there.

## Deploying

`vercel.json` is included. Without Supabase variables a Vercel deployment keeps state in a temporary file that does not survive between sessions; the sidebar footer will say so. Not deployed by me.

## Documents

`docs/status.md`, `docs/requirements-matrix.md`, `docs/research.md`, `docs/playbook.md`, `docs/test-results.md`, `docs/demo-script.md`, `docs/qa/` (before and after screenshots at three sizes, comparison pairs, QA scripts and results), `contrib/ci-summary/README.md`.

`contrib/ci-summary/` is separate from the application: nothing in `src/` imports it, and it has not been submitted anywhere.

Version 1 is on the branch `backup/revenue-os-v1`; version 2 is in this branch's history.
