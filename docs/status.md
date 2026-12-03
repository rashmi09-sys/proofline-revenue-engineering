# Implementation status

Version 3, built 1 December 2026 by a candidate for Proofline's Founding GTM Lead role. Not a Proofline product; not reviewed or endorsed by Proofline.

## Version 4: Linear and Raycast direction

The whole application now runs in a dark-first shell with six destinations. Each destination opens on a board of compact cards; detail appears only when a record is clicked.

| Destination | Primary screen | Opens |
|---|---|---|
| Overview | Pipeline board, Research to Adopted. Stage is derived from recorded facts and cannot be set by hand | Account drawer |
| Discover | Compact company records: researched and not yet analysed | Account drawer, live analysis |
| Engage | Task board derived from each account: decision owner, outreach, discovery, follow-up | Editable outreach draft, question checklist, committee |
| Prove | Evaluations by status | The evaluation lab |
| Convert | Commercial cases by deal stage | The commercial desk |
| Founder | Decisions: pending, in progress, resolved | Recommendation, approve, defer, reject |

Also new: a command palette (Ctrl or ⌘ K) with thirteen working commands, contextual actions and in-palette drafts; keyboard navigation (`G` then a letter, `[`, `/`, `X` to select); light mode; streamed progress while a repository is analysed.

**Still in their earlier layouts**, restyled: clinic, decision room, trust, commercial desk, adoption, feedback loop, roadmap, thesis, experiments, sources, account workspace.

**Not built:** the measured competitive-evaluation workspace (findings accepted, fixed, dismissed). It needs imported evidence; the lab's Compare tab shows only what Proofline's own pages attribute to each reviewer and says so.

## Added after version 3: automatic account research

Missions are no longer limited to three hand-built accounts. Paste any public GitHub repository and the server reads it and builds the mission: topology, delivery path, recent infrastructure changes, a rule-based fit verdict, potential risks, proposed use case and next action. The Discover tab ranks 23 already-scanned repositories and builds any of them in one click. Details and limits are in the README.

**Not yet proven:** a live scan of a Terraform-heavy repository from a normal network. See `docs/test-results.md`.

## What changed in version 3

**Interface, rebuilt.** The horizontal navigation and the numbered document sections are gone. Every workspace is now a console screen with a left sidebar grouped by the customer journey, a command palette (Ctrl or ⌘ K), one line of purpose, one primary action, and detail in drawers, tabs and tooltips. Visible text fell by 60 to 85% per page with nothing deleted (`docs/test-results.md`).

| Workspace | Now built around |
|---|---|
| Mission control | A "now" card, four separate measures, a journey board of accounts, blockers with readiness rings, founder decisions, product changes ranked by evidence |
| Market thesis | An opportunity map (fit against effort, sized by evidence), a positioning matrix, the founder's own argument |
| Experiments | Result against a threshold marker per experiment; details and inputs in a drawer |
| Customer missions | Deployment topology from observed data with clickable tiles, a five-person committee map, an evidence timeline, discovery, a recommended next action |
| Proof-of-value lab | An interactive dependency graph with risk indicators, an eight-stage pipeline, code diffs, runtime evidence per node, before-and-after remediation, one advancing primary action |
| Integration clinic | An interactive terminal with setup toggles, diagnostic steps, failure states, a resolution timeline |
| Decision rooms | A readiness ring from four visible parts, evaluation progress, stakeholder alignment, a criteria board |
| Commercial desk | Deal milestones, three-plan pricing comparison, a slider-driven return calculator, a decision timeline, founder approval |
| Adoption | A lifecycle matrix per organisation, retention signals, flags with their rules |
| Feedback loop | A flow from signal to product priority to commercial impact |
| Founder room | A decision board with inline approve, defer and reject |
| Playbook | A 30/60/90 roadmap with dependency highlighting and a milestone inspector |

**Inconsistencies fixed.**

| Issue | Fix | Proof |
|---|---|---|
| A draft room counted as an active evaluation | Rooms have a status (draft, active, decided). Only active rooms count. The live workspace now reads 0 | Unit test and browser check: 0 → 1 → 0 as the status changes |
| Matrix named a TypeScript SDK feature; report described a CLI patch | One contribution, described identically everywhere: the CLI job-summary patch in `contrib/ci-summary` | Unit test on row T2 |
| A public CLI pull request was listed although its ownership could not be verified | Removed everywhere: seed data, sources, requirements matrix, contributions drawer and documents | Unit test and browser check |
| Simulated results could be read as Proofline's | Every lab result and stored run carries the engine label "LOCAL SIMULATOR (not Proofline, not Kian)"; simulator badges on the header, each finding and the evidence; a watermark on the graph; the clinic terminal is titled as simulated | Unit and browser checks |
| Unverified metrics | Prices, dataset counts, room counts, return arithmetic and demo measures are asserted in tests | `tests/workspace.test.ts` |
| A feedback cluster was marked "raised with founder" | Nothing has been raised with anyone. Reset to "new" | Unit test |
| Skipped research | Read: four more comparison pages, the founder's November essay, the GitHub Actions integration page, the Python SDK, MCP server, Session Recorder and skills repositories, and the X profile | `docs/research.md` |

## Real

- Three missions: repository contents, workflow files, commit and author counts and pull requests, at recorded commits.
- Every statement about Proofline, from the sources in `src/lib/sources.ts`, read on 1 December 2026.
- Rules, reports and arithmetic: tested code.

## Simulated, and labelled wherever it appears

- **The lab.** Repository, commits, environment snapshot and findings are fixtures.
- **Clinic output.** Reconstructed from documentation.
- **The demo environment.** One account with its evaluation, commercial case and adoption record; four organisations; two experiment results.

## Remaining limitations

| Item | Why | What it needs |
|---|---|---|
| Real Proofline CLI or SDK in the lab | No token; a review request spends an organisation's credits | A token from a consenting organisation, and your say-so |
| Registrations, retained, paying | Need Proofline's console analytics | Access. Shown as unavailable |
| Automatic scan | Reads one repository per company; a company's infrastructure may live elsewhere. About six scans an hour without a token. Up to 400 Terraform and 120 workflow files; the mission says when it hit a cap | A `GITHUB_TOKEN`; your eye on each result |
| Customer conversations, contacts, incidents | None held or researched | Week one |
| Hosted persistence | Supabase backend is written and unit-tested against a mocked PostgREST; it switches on when `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are set in Vercel. Until then production keeps each visitor's data in a temporary file that does not survive a restart | You: a Supabase project, `supabase/schema.sql`, two variables |
| Deployment | Live at https://proofline-revenue-engineering.vercel.app; pushes to `main` deploy automatically | — |
| Research not read | 14 of 19 comparison pages (index only); LinkedIn; YouTube; posts on X did not render without signing in | A signed-in browser pass |
| "Understandable in five seconds" | Checked by proxy (one-line purpose, one primary action, title in the first fold), not with people | Five minutes with someone who has not seen it |
| Browser QA ran in headless Chrome | Your browser cannot reach the build workspace | Open it locally |
| Not every screenshot was viewed | See `docs/test-results.md` for which were | — |
| Decision rooms are single-user | No identities or presence; the audit log records what and when, not who | Authentication |
| Visitor isolation | Each browser gets its own workspace keyed by a random httpOnly cookie. It is isolation, not login: clearing cookies starts a new workspace, and there are no accounts or roles | Authentication, if several people must share one workspace |
| Reviewer comparison | Counts what was imported. It does not verify the export, judge severity, or run either reviewer. The only comparison shipped is a simulated example in the demo workspace | A real side-by-side evaluation export |
| Feedback clustering | By hand: the operator picks the priority | — |
| Readiness score | A count of four visible parts. A room with no blockers or objections recorded scores those parts as clear | Treat it as a checklist, not a forecast |
| The lab graph on a phone | Scrolls sideways inside its card | — |

## Kept separate

`contrib/ci-summary/` is a standalone script, tests and patch for the Proofline CLI. The application does not import it. No external pull request has been opened.

The previous versions are on `backup/revenue-os-v1` and in this branch's history.
