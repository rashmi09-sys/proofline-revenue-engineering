# Test results

## Version 7 (final pass), 3 December 2026, production build

- `npx vitest run`: **81 of 81** in 4 files. New: reviewer comparison (parsing, counting, limits, simulated-versus-measured rules), per-visitor storage, visitor cookie, Supabase row scoping against a mocked PostgREST.
- `node --test contrib/ci-summary/test/*.test.mjs`: 7 of 7. `npx tsc --noEmit` and `next build`: clean.
- Browser suite `docs/qa/scripts/final-v7.mjs`: **128 of 128** in headless Chrome. 23 routes at 1440, 820 and 390 pixels wide with no horizontal overflow and no console errors, plus:
  - comparison: simulated example labelled in the demo, live empty until an import, a bad file refused with the reason, an imported file labelled measured with its source, the five measures checked against hand-counted values, survives a reload;
  - isolation: a second browser context does not see the import, cannot remove it, and its reset does not touch it; a forged or path-shaped visitor id is replaced; the cookie is not readable by page scripts;
  - secrets: with a sentinel `GITHUB_TOKEN` set, the value and the variable names are absent from `/api/state`, the served HTML and every file in `.next/static`;
  - hardening: simulated rows refused in live, malformed and oversized imports refused, imported rows cannot be edited;
  - the walkthrough visits its seven screens in order; no screen carries the removed pull request attribution.
- Screenshots viewed by me: `docs/qa/v7-final/` comparison at desktop, tablet and mobile, the import drawer, the walkthrough bar on mobile, the workspace menu. The other routes were checked by the suite, not by eye, in this pass.
- Not tested: a live Supabase project (none was available), and Safari or Firefox.


## Version 4

Linear and Raycast direction, run on 1 December 2026 against a production build.

## Automated

- `npx vitest run`: **73 of 73** passed in 3 files (lab simulator, workspace rules, repository scanner and pipeline stages).
- `node --test contrib/ci-summary/test/*.test.mjs`: **7 of 7**.
- `npx tsc --noEmit` and `next build`: clean.

## Browser QA

`docs/qa/scripts/v6-browser-qa.mjs`, headless Chrome: **93 of 93** checks passed.

- All 21 routes at 1440×900, 820×1180 and 390×844: render, no page overflow.
- The six primary screens show no paragraph and no permanent side panel.
- Command palette: all 13 commands present; a live repository analysis from the palette; `G` shortcuts to every destination.
- Engage: tasks move only when the work is recorded. Pipeline: the account moved to Engaged after a logged conversation.
- Prove, Convert, Founder: cards open their detail; approving a decision moves it; the live workspace invents no deals.
- No simulated record in the live workspace; no send endpoint; no console errors.

Screenshots: `docs/qa/v6-final/`. Earlier checkpoints: `docs/qa/v4-checkpoint/`, `docs/qa/v5-checkpoint/`. The version 3 suite (`browser-qa.mjs`, 342 checks) targets the previous layout and no longer applies.

### Not verified

- **Looked at by eye:** Overview, Discover, the account drawer, Engage, Prove, Convert, Founder, the lab, and six older detail screens at desktop size. Tablet and mobile were checked by script only, apart from three mobile captures at the first checkpoint.
- **Company logos** load from GitHub in a normal browser; the test browser could not reach that host, so screenshots show monograms.
- **Five-second comprehension** was not tested with people.
- **Detail screens** (clinic, decision room, trust, desk, adoption, feedback loop, roadmap, thesis, experiments, sources, account workspace) carry the new look and shell but keep their earlier layouts.

### Every check

| Check | Result | Detail |
|---|---|---|
| desktop / renders without page overflow | pass | over=0 |
| desktop /discover renders without page overflow | pass | over=0 |
| desktop /engage renders without page overflow | pass | over=0 |
| desktop /prove renders without page overflow | pass | over=0 |
| desktop /prove/lab renders without page overflow | pass | over=0 |
| desktop /convert renders without page overflow | pass | over=0 |
| desktop /founder renders without page overflow | pass | over=0 |
| desktop /playbook renders without page overflow | pass | over=0 |
| desktop /founder/brief renders without page overflow | pass | over=0 |
| desktop /thesis renders without page overflow | pass | over=0 |
| desktop /experiments renders without page overflow | pass | over=0 |
| desktop /missions renders without page overflow | pass | over=0 |
| desktop /missions/fleetdm-fleet renders without page overflow | pass | over=0 |
| desktop /clinic renders without page overflow | pass | over=0 |
| desktop /rooms renders without page overflow | pass | over=0 |
| desktop /rooms/room-sim-orders renders without page overflow | pass | over=0 |
| desktop /trust renders without page overflow | pass | over=0 |
| desktop /desk?d=deal-sim-orders renders without page overflow | pass | over=0 |
| desktop /adoption renders without page overflow | pass | over=0 |
| desktop /loop renders without page overflow | pass | over=0 |
| desktop /sources renders without page overflow | pass | over=0 |
| tablet / renders without page overflow | pass | over=0 |
| tablet /discover renders without page overflow | pass | over=0 |
| tablet /engage renders without page overflow | pass | over=0 |
| tablet /prove renders without page overflow | pass | over=0 |
| tablet /prove/lab renders without page overflow | pass | over=0 |
| tablet /convert renders without page overflow | pass | over=0 |
| tablet /founder renders without page overflow | pass | over=0 |
| tablet /playbook renders without page overflow | pass | over=0 |
| tablet /founder/brief renders without page overflow | pass | over=0 |
| tablet /thesis renders without page overflow | pass | over=0 |
| tablet /experiments renders without page overflow | pass | over=0 |
| tablet /missions renders without page overflow | pass | over=0 |
| tablet /missions/fleetdm-fleet renders without page overflow | pass | over=0 |
| tablet /clinic renders without page overflow | pass | over=0 |
| tablet /rooms renders without page overflow | pass | over=0 |
| tablet /rooms/room-sim-orders renders without page overflow | pass | over=0 |
| tablet /trust renders without page overflow | pass | over=0 |
| tablet /desk?d=deal-sim-orders renders without page overflow | pass | over=0 |
| tablet /adoption renders without page overflow | pass | over=0 |
| tablet /loop renders without page overflow | pass | over=0 |
| tablet /sources renders without page overflow | pass | over=0 |
| mobile / renders without page overflow | pass | over=0 |
| mobile /discover renders without page overflow | pass | over=0 |
| mobile /engage renders without page overflow | pass | over=0 |
| mobile /prove renders without page overflow | pass | over=0 |
| mobile /prove/lab renders without page overflow | pass | over=0 |
| mobile /convert renders without page overflow | pass | over=0 |
| mobile /founder renders without page overflow | pass | over=0 |
| mobile /playbook renders without page overflow | pass | over=0 |
| mobile /founder/brief renders without page overflow | pass | over=0 |
| mobile /thesis renders without page overflow | pass | over=0 |
| mobile /experiments renders without page overflow | pass | over=0 |
| mobile /missions renders without page overflow | pass | over=0 |
| mobile /missions/fleetdm-fleet renders without page overflow | pass | over=0 |
| mobile /clinic renders without page overflow | pass | over=0 |
| mobile /rooms renders without page overflow | pass | over=0 |
| mobile /rooms/room-sim-orders renders without page overflow | pass | over=0 |
| mobile /trust renders without page overflow | pass | over=0 |
| mobile /desk?d=deal-sim-orders renders without page overflow | pass | over=0 |
| mobile /adoption renders without page overflow | pass | over=0 |
| mobile /loop renders without page overflow | pass | over=0 |
| mobile /sources renders without page overflow | pass | over=0 |
| /: no paragraph and no permanent side panel on the primary screen | pass | {"para":0,"words":38,"aside":0} |
| /discover: no paragraph and no permanent side panel on the primary screen | pass | {"para":0,"words":172,"aside":0} |
| /engage: no paragraph and no permanent side panel on the primary screen | pass | {"para":0,"words":50,"aside":0} |
| /prove: no paragraph and no permanent side panel on the primary screen | pass | {"para":0,"words":22,"aside":0} |
| /convert: no paragraph and no permanent side panel on the primary screen | pass | {"para":0,"words":28,"aside":0} |
| /founder: no paragraph and no permanent side panel on the primary screen | pass | {"para":0,"words":47,"aside":0} |
| six destinations | pass |  |
| command palette lists all 13 commands | pass |  |
| palette analyses a repository live and opens the account | pass |  |
| G then E goes to /engage | pass |  |
| G then P goes to /prove | pass |  |
| G then C goes to /convert | pass |  |
| G then F goes to /founder | pass |  |
| G then O goes to / | pass |  |
| engage: three task kinds per active account, all To do | pass |  |
| asking a question moves the task to In progress | pass |  |
| outreach is an editable draft that cannot be sent | pass |  |
| logging a real conversation completes outreach and adds a follow-up | pass |  |
| the logged conversation moved Fleet to Engaged on the pipeline | pass |  |
| prove: evaluations grouped by real status | pass |  |
| an evaluation opens the lab with its criteria | pass |  |
| lab finding is labelled simulated and the panel stays short | pass | 128 words |
| convert: the simulated case sits at its real stage and needs the founder | pass |  |
| a case opens pricing, ROI and proposal | pass |  |
| live convert invents no deals | pass |  |
| a decision opens its recommendation | pass |  |
| approving moves it to Resolved | pass |  |
| live workspace still holds no simulated record | pass |  |
| no send endpoint exists | pass |  |
| no console errors across the run | pass |  |
