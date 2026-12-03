# Revenue Engineering for Proofline

**From production risk to repeatable revenue.** An unofficial workspace built by a candidate for Proofline's Founding GTM Lead role, to show what I would do after being hired. It is not a Proofline product and has not been reviewed or endorsed by Proofline.

Read `docs/status.md` first: it lists what is complete, simulated and blocked, and where this falls short of the brief.

## Run

```bash
npm install
npm run dev      # http://localhost:3000, opens on a three-minute walkthrough
npm test         # 73 app tests and 7 contribution tests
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
| | `/missions` | **Paste any public GitHub repository**: it is read and turned into a mission automatically. Plus 23 already-scanned repositories to build from |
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
  scan.ts                     Automatic account research: reads a public repository through GitHub's API
                              and builds a mission; read-only, rule-based, every line sourced
  lab.ts                      Five scenarios, rule-based evaluators, LCS line diff
  clinic.ts                   Eleven cases, each a deterministic function of its setup
  thesis.ts trust.ts playbook.ts jd.ts sources.ts missions.ts tour.ts   Content, each item tagged with its basis
  rules.ts                    Adoption flags, experiment call, room standing, readiness, ROI, measures
  reports.ts                  Evaluation report, proposal, engineering issue
  reducer.ts                  Every state change: one validated, pure function, with audit entry
  seed.ts                     The live workspace and the demo environment
  guard.ts                    Access key and write rate limit
  store/                      Local file and Supabase backends
src/app/api/                  state, mutate, reset, scan, compare, lab/run, unlock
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

**Storage and isolation.** Every browser gets its own workspace. The server issues a random 128-bit id in an `HttpOnly; SameSite=Lax; Secure` cookie and uses it as the only key to that visitor's document; no request body can name another workspace. Locally each visitor is a JSON file under `.data/visitors`. For a hosted deployment run `supabase/schema.sql`, then set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`: one row per visitor, row level security on with no policies, so only the server can read the table. A visitor who changes nothing stores nothing. The workspace menu resets the demo workspace alone, or everything.

**Reviewer comparison** (`/prove/compare`, `src/lib/compare.ts`). Import a CSV or JSON export of a side-by-side evaluation: one row per finding with `pr, reviewer, file, line, title, outcome, reviewed_at, merged_at`. The screen counts, per reviewer, findings fixed by the team, dismissed, raised by both (same file within three lines on the same pull request), raised alone, fixed and raised alone, and median review-to-merge time. Imports are labelled "Measured · imported" with their stated source and cannot be edited afterwards. The one seeded comparison lives in the demo workspace, is labelled "Simulated example", and the reducer refuses simulated rows in the live workspace. Nothing is computed that the rows do not contain: missing timing reads "Not imported".

**Secrets.** `GITHUB_TOKEN` and the Supabase key are read only in server route handlers. The browser learns only whether a token is configured (a boolean). A browser check greps the client bundle and served HTML for both.

**Safety.** No send endpoint exists. The Proofline client only reads and is unused without a token. Nothing writes to a third party. Set `REVENG_ACCESS_KEY` to lock the API.

## Automatic account research

On **Customer missions**, paste `owner/name` or a github.com address. The server reads the repository's file list, up to 400 Terraform files, up to 120 workflow files and 90 days of commits, then writes the mission: deployment topology, delivery path, recent infrastructure changes, a fit verdict, potential risks, a proposed use case, open questions and a next action.

- **Observed** lines link to the file at the commit that was read. **Inferred** lines come from named rules and say "no failure is known". Nothing is invented: no incidents, no contacts, no tools.
- The verdict is a rule over what was found: ECS with Terraform applied in GitHub Actions is the documented path; EKS is held because cluster workloads are not read; anything else is code review only.
- It states its own limits (files not read, capped counts) on the mission.
- Read-only. It looks nobody up and writes nothing to GitHub.
- Without a token GitHub allows about six scans an hour. Set `GITHUB_TOKEN` (no scopes needed) for more.

The **Discover** tab ranks the 23 dataset repositories that have no mission yet and builds any of them with one click.

## Interface

Dark-first, with a light mode. Six destinations in a collapsible sidebar: Overview, Discover, Engage, Prove, Convert, Founder. Each opens on a board or list of compact records; clicking a record opens its detail in a drawer or a dedicated view.

- **Command palette:** Ctrl or ⌘ K. Paste `owner/name` to analyse a repository; Tab on a company for its actions.
- **Keyboard:** `G` then `O D E P C F` to move; `[` collapses the sidebar; `/` opens the palette; `X` selects a card; Ctrl or ⌘ Enter runs the lab.
- **Pipeline stage** is derived (`stageOf` in `src/lib/intel.ts`): a draft evaluation moves nothing.

## Deploying

Deployed at https://proofline-revenue-engineering.vercel.app; pushes to `main` deploy automatically. Set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and `GITHUB_TOKEN` in Vercel → Settings → Environment Variables (mark them Sensitive). Without the Supabase variables each visitor's state sits in a temporary file that does not survive a restart.

## Documents

`docs/status.md`, `docs/requirements-matrix.md`, `docs/research.md`, `docs/playbook.md`, `docs/test-results.md`, `docs/demo-script.md`, `docs/qa/` (before and after screenshots at three sizes, comparison pairs, QA scripts and results), `contrib/ci-summary/README.md`.

`contrib/ci-summary/` is separate from the application: nothing in `src/` imports it, and it has not been submitted anywhere.

Version 1 is on the branch `backup/revenue-os-v1`; version 2 is in this branch's history.
