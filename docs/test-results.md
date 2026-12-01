# Test results

Run on 1 December 2026 against a production build (`next build`, `next start`).

## Automated

- `npx vitest run`: **70 of 70** passed, in 3 files.
  - `tests/lab.test.ts` (22): each of the five scenarios raises a finding on the change, clears on the fix and is clean on the base; findings cite code and recorded infrastructure; every result is stamped with the simulator engine label; before and after metrics for the capacity and network scenarios.
  - `tests/workspace.test.ts` (40): the live workspace holds no simulated or invented record; a draft room is not an active evaluation, and the count follows the room status; buying readiness; reducer validation; published prices; dataset counts (26 repositories, 11 clinic cases, 21 milestones, 5 scenarios); pull request #75 is never described as the candidate's or as accepted; storage backends.
  - `tests/scan.test.ts` (8): the automatic repository scanner against a fake GitHub: address parsing, Terraform and workflow parsing, exact counts, every statement observed with a link or inferred by a rule, classification rules, stated limits, refusals (private, missing, rate-limited), read-only requests.
- `node --test contrib/ci-summary/test/*.test.mjs`: **7 of 7** passed.
- `npx tsc --noEmit`: clean. `next build`: clean.

## Browser QA

`docs/qa/scripts/browser-qa.mjs`, headless Chrome through Puppeteer. Every page was opened at **1440×900 (desktop), 820×1180 (tablet) and 390×844 (mobile)**: **342 of 342** checks passed. `docs/qa/scripts/locked-mode-qa.mjs`: **5 of 5**.

Screenshots: `docs/qa/v3-after/` (48 page captures and 6 interaction states), `docs/qa/v2-before/`, and side-by-side pairs in `docs/qa/compare/`.

### Visible text, before and after (desktop, words inside the page body)

Measured by `docs/qa/scripts/measure-words.mjs`. The target was a reduction of at least 60% on every page (the missions list was re-measured after the automatic-analysis panel was added) with no information deleted: the detail moved into drawers, tabs and tooltips.

| Page | Words before | Words after | Reduction | Height before | Height after |
|---|---|---|---|---|---|
| / | 530 | 164 | 69% | 1481px | 900px |
| /thesis | 701 | 145 | 79% | 2178px | 900px |
| /experiments | 375 | 150 | 60% | 1227px | 935px |
| /missions | 318 | 121 | 62% | 1243px | 900px |
| /missions/fleetdm-fleet | 857 | 151 | 82% | 2473px | 900px |
| /lab | 687 | 138 | 80% | 1953px | 900px |
| /clinic | 580 | 217 | 63% | 1638px | 900px |
| /rooms/room-fleetdm-fleet | 771 | 283 | 63% | 2066px | 1055px |
| /trust | 547 | 179 | 67% | 1693px | 900px |
| /desk | 623 | 216 | 65% | 1803px | 1183px |
| /adoption | 251 | 72 | 71% | 1515px | 900px |
| /loop | 516 | 145 | 72% | 1629px | 900px |
| /founder | 564 | 183 | 68% | 1736px | 1072px |
| /playbook | 1357 | 237 | 83% | 4163px | 900px |
| /sources | 1665 | 246 | 85% | 5158px | 900px |

### Automatic scan: what was and was not exercised

The build workspace can reach GitHub's API for one repository only (this one). So: the live path was run end to end against this repository (no Terraform, verdict "Code review only"); the parser was run over eight real cloned repositories, including Fleet, Onyx, Mattermost, Langfuse and PostHog, through a local stand-in for the API; and the rest is covered by the unit tests. **A live scan of a Terraform-heavy repository from a normal network has not been run.** Try fleetdm/fleet first.

### What was looked at by eye

I viewed the desktop captures of mission control, lab (idle, finding, fixed), mission, decision room, commercial desk, feedback loop, founder room, playbook, clinic (failing and resolved) and thesis; the mobile captures of lab, desk, mission, mission control and clinic; and the tablet captures of lab, founder room and feedback loop. The remaining captures were checked by script only (title in the first fold, no horizontal overflow, one primary action, a one-line purpose).

"Understandable within five seconds" was not tested with people. The script checks proxies for it: one line of purpose of at most 26 words, exactly one primary action in the header, and the title in the first fold at all three sizes.

### Every check

| Check | Result | Detail |
|---|---|---|
| desktop / renders with title in the first fold | pass | Mission control |
| desktop / has no horizontal overflow | pass | overflow 0px |
| desktop / states its purpose in one line | pass | What needs a decision today. |
| desktop / has exactly one primary action in the header | pass | primary=1 |
| desktop /founder renders with title in the first fold | pass | Founder room |
| desktop /founder has no horizontal overflow | pass | overflow 0px |
| desktop /founder states its purpose in one line | pass | Thirty minutes a week: facts, what they mean, and what only the founder can decide. |
| desktop /founder has exactly one primary action in the header | pass | primary=1 |
| desktop /playbook renders with title in the first fold | pass | First 90 days |
| desktop /playbook has no horizontal overflow | pass | overflow 0px |
| desktop /playbook states its purpose in one line | pass | My proposal, not Proofline's targets. No revenue figures until a baseline exists. |
| desktop /playbook has exactly one primary action in the header | pass | primary=1 |
| desktop /thesis renders with title in the first fold | pass | Market thesis |
| desktop /thesis has no horizontal overflow | pass | overflow 0px |
| desktop /thesis states its purpose in one line | pass | Where to spend the first weeks, ranked by what can be evaluated today. |
| desktop /thesis has exactly one primary action in the header | pass | primary=1 |
| desktop /experiments renders with title in the first fold | pass | Revenue experiments |
| desktop /experiments has no horizontal overflow | pass | overflow 0px |
| desktop /experiments states its purpose in one line | pass | Thresholds are set before the result. No result, no recommendation. |
| desktop /experiments has exactly one primary action in the header | pass | primary=1 |
| desktop /missions renders with title in the first fold | pass | Customer missions |
| desktop /missions has no horizontal overflow | pass | overflow 0px |
| desktop /missions states its purpose in one line | pass | Paste a public GitHub repository; the mission builds itself. |
| desktop /missions/fleetdm-fleet renders with title in the first fold | pass | Fleet |
| desktop /missions/fleetdm-fleet has no horizontal overflow | pass | overflow 0px |
| desktop /missions/fleetdm-fleet states its purpose in one line | pass | fleetdm/fleet @ 722ead9 |
| desktop /missions/fleetdm-fleet has exactly one primary action in the header | pass | primary=1 |
| desktop /lab renders with title in the first fold | pass | Proof-of-value lab |
| desktop /lab has no horizontal overflow | pass | overflow 0px |
| desktop /lab states its purpose in one line | pass | Follow one change into production. Run it, fix it, run it again. |
| desktop /lab has exactly one primary action in the header | pass | primary=1 |
| desktop /clinic renders with title in the first fold | pass | Integration clinic |
| desktop /clinic has no horizontal overflow | pass | overflow 0px |
| desktop /clinic states its purpose in one line | pass | Sort it, reproduce it, then fix it or hand engineering a case. |
| desktop /clinic has exactly one primary action in the header | pass | primary=1 |
| desktop /rooms renders with title in the first fold | pass | Evaluation decision rooms |
| desktop /rooms has no horizontal overflow | pass | overflow 0px |
| desktop /rooms states its purpose in one line | pass | 1 active evaluation · 0 draft. Drafts are preparation and are not counted. |
| desktop /rooms has exactly one primary action in the header | pass | primary=1 |
| desktop /rooms/room-sim-orders renders with title in the first fold | pass | Sample account (simulated) |
| desktop /rooms/room-sim-orders has no horizontal overflow | pass | overflow 0px |
| desktop /rooms/room-sim-orders states its purpose in one line | pass | An evaluation in progress, with criteria the customer agreed. |
| desktop /rooms/room-sim-orders has exactly one primary action in the header | pass | primary=1 |
| desktop /trust renders with title in the first fold | pass | Trust center |
| desktop /trust has no horizontal overflow | pass | overflow 0px |
| desktop /trust states its purpose in one line | pass | What is read, where it goes, and what the public pages leave unanswered. |
| desktop /trust has exactly one primary action in the header | pass | primary=1 |
| desktop /desk?d=deal-sim-orders renders with title in the first fold | pass | Commercial desk |
| desktop /desk?d=deal-sim-orders has no horizontal overflow | pass | overflow 0px |
| desktop /desk?d=deal-sim-orders states its purpose in one line | pass | List prices only. Anything else waits for the founder. |
| desktop /desk?d=deal-sim-orders has exactly one primary action in the header | pass | primary=1 |
| desktop /adoption renders with title in the first fold | pass | Adoption and expansion |
| desktop /adoption has no horizontal overflow | pass | overflow 0px |
| desktop /adoption states its purpose in one line | pass | Install to renewal, with the rule behind every flag. |
| desktop /adoption has exactly one primary action in the header | pass | primary=1 |
| desktop /loop renders with title in the first fold | pass | Feedback loop |
| desktop /loop has no horizontal overflow | pass | overflow 0px |
| desktop /loop states its purpose in one line | pass | What blocks a sale, traced to the product change that would unblock it. |
| desktop /loop has exactly one primary action in the header | pass | primary=1 |
| desktop /sources renders with title in the first fold | pass | Sources and coverage |
| desktop /sources has no horizontal overflow | pass | overflow 0px |
| desktop /sources states its purpose in one line | pass | What is real, what is simulated, what is blocked, and where every fact came from. |
| tablet / renders with title in the first fold | pass | Mission control |
| tablet / has no horizontal overflow | pass | overflow 0px |
| tablet / states its purpose in one line | pass | What needs a decision today. |
| tablet / has exactly one primary action in the header | pass | primary=1 |
| tablet / sidebar is collapsed behind a menu button | pass |  |
| tablet /founder renders with title in the first fold | pass | Founder room |
| tablet /founder has no horizontal overflow | pass | overflow 0px |
| tablet /founder states its purpose in one line | pass | Thirty minutes a week: facts, what they mean, and what only the founder can decide. |
| tablet /founder has exactly one primary action in the header | pass | primary=1 |
| tablet /founder sidebar is collapsed behind a menu button | pass |  |
| tablet /playbook renders with title in the first fold | pass | First 90 days |
| tablet /playbook has no horizontal overflow | pass | overflow 0px |
| tablet /playbook states its purpose in one line | pass | My proposal, not Proofline's targets. No revenue figures until a baseline exists. |
| tablet /playbook has exactly one primary action in the header | pass | primary=1 |
| tablet /playbook sidebar is collapsed behind a menu button | pass |  |
| tablet /thesis renders with title in the first fold | pass | Market thesis |
| tablet /thesis has no horizontal overflow | pass | overflow 0px |
| tablet /thesis states its purpose in one line | pass | Where to spend the first weeks, ranked by what can be evaluated today. |
| tablet /thesis has exactly one primary action in the header | pass | primary=1 |
| tablet /thesis sidebar is collapsed behind a menu button | pass |  |
| tablet /experiments renders with title in the first fold | pass | Revenue experiments |
| tablet /experiments has no horizontal overflow | pass | overflow 0px |
| tablet /experiments states its purpose in one line | pass | Thresholds are set before the result. No result, no recommendation. |
| tablet /experiments has exactly one primary action in the header | pass | primary=1 |
| tablet /experiments sidebar is collapsed behind a menu button | pass |  |
| tablet /missions renders with title in the first fold | pass | Customer missions |
| tablet /missions has no horizontal overflow | pass | overflow 0px |
| tablet /missions states its purpose in one line | pass | Paste a public GitHub repository; the mission builds itself. |
| tablet /missions sidebar is collapsed behind a menu button | pass |  |
| tablet /missions/fleetdm-fleet renders with title in the first fold | pass | Fleet |
| tablet /missions/fleetdm-fleet has no horizontal overflow | pass | overflow 0px |
| tablet /missions/fleetdm-fleet states its purpose in one line | pass | fleetdm/fleet @ 722ead9 |
| tablet /missions/fleetdm-fleet has exactly one primary action in the header | pass | primary=1 |
| tablet /missions/fleetdm-fleet sidebar is collapsed behind a menu button | pass |  |
| tablet /lab renders with title in the first fold | pass | Proof-of-value lab |
| tablet /lab has no horizontal overflow | pass | overflow 0px |
| tablet /lab states its purpose in one line | pass | Follow one change into production. Run it, fix it, run it again. |
| tablet /lab has exactly one primary action in the header | pass | primary=1 |
| tablet /lab sidebar is collapsed behind a menu button | pass |  |
| tablet /clinic renders with title in the first fold | pass | Integration clinic |
| tablet /clinic has no horizontal overflow | pass | overflow 0px |
| tablet /clinic states its purpose in one line | pass | Sort it, reproduce it, then fix it or hand engineering a case. |
| tablet /clinic has exactly one primary action in the header | pass | primary=1 |
| tablet /clinic sidebar is collapsed behind a menu button | pass |  |
| tablet /rooms renders with title in the first fold | pass | Evaluation decision rooms |
| tablet /rooms has no horizontal overflow | pass | overflow 0px |
| tablet /rooms states its purpose in one line | pass | 1 active evaluation · 0 draft. Drafts are preparation and are not counted. |
| tablet /rooms has exactly one primary action in the header | pass | primary=1 |
| tablet /rooms sidebar is collapsed behind a menu button | pass |  |
| tablet /rooms/room-sim-orders renders with title in the first fold | pass | Sample account (simulated) |
| tablet /rooms/room-sim-orders has no horizontal overflow | pass | overflow 0px |
| tablet /rooms/room-sim-orders states its purpose in one line | pass | An evaluation in progress, with criteria the customer agreed. |
| tablet /rooms/room-sim-orders has exactly one primary action in the header | pass | primary=1 |
| tablet /rooms/room-sim-orders sidebar is collapsed behind a menu button | pass |  |
| tablet /trust renders with title in the first fold | pass | Trust center |
| tablet /trust has no horizontal overflow | pass | overflow 0px |
| tablet /trust states its purpose in one line | pass | What is read, where it goes, and what the public pages leave unanswered. |
| tablet /trust has exactly one primary action in the header | pass | primary=1 |
| tablet /trust sidebar is collapsed behind a menu button | pass |  |
| tablet /desk?d=deal-sim-orders renders with title in the first fold | pass | Commercial desk |
| tablet /desk?d=deal-sim-orders has no horizontal overflow | pass | overflow 0px |
| tablet /desk?d=deal-sim-orders states its purpose in one line | pass | List prices only. Anything else waits for the founder. |
| tablet /desk?d=deal-sim-orders has exactly one primary action in the header | pass | primary=1 |
| tablet /desk?d=deal-sim-orders sidebar is collapsed behind a menu button | pass |  |
| tablet /adoption renders with title in the first fold | pass | Adoption and expansion |
| tablet /adoption has no horizontal overflow | pass | overflow 0px |
| tablet /adoption states its purpose in one line | pass | Install to renewal, with the rule behind every flag. |
| tablet /adoption has exactly one primary action in the header | pass | primary=1 |
| tablet /adoption sidebar is collapsed behind a menu button | pass |  |
| tablet /loop renders with title in the first fold | pass | Feedback loop |
| tablet /loop has no horizontal overflow | pass | overflow 0px |
| tablet /loop states its purpose in one line | pass | What blocks a sale, traced to the product change that would unblock it. |
| tablet /loop has exactly one primary action in the header | pass | primary=1 |
| tablet /loop sidebar is collapsed behind a menu button | pass |  |
| tablet /sources renders with title in the first fold | pass | Sources and coverage |
| tablet /sources has no horizontal overflow | pass | overflow 0px |
| tablet /sources states its purpose in one line | pass | What is real, what is simulated, what is blocked, and where every fact came from. |
| tablet /sources sidebar is collapsed behind a menu button | pass |  |
| mobile / renders with title in the first fold | pass | Mission control |
| mobile / has no horizontal overflow | pass | overflow 0px |
| mobile / states its purpose in one line | pass | What needs a decision today. |
| mobile / has exactly one primary action in the header | pass | primary=1 |
| mobile / sidebar is collapsed behind a menu button | pass |  |
| mobile /founder renders with title in the first fold | pass | Founder room |
| mobile /founder has no horizontal overflow | pass | overflow 0px |
| mobile /founder states its purpose in one line | pass | Thirty minutes a week: facts, what they mean, and what only the founder can decide. |
| mobile /founder has exactly one primary action in the header | pass | primary=1 |
| mobile /founder sidebar is collapsed behind a menu button | pass |  |
| mobile /playbook renders with title in the first fold | pass | First 90 days |
| mobile /playbook has no horizontal overflow | pass | overflow 0px |
| mobile /playbook states its purpose in one line | pass | My proposal, not Proofline's targets. No revenue figures until a baseline exists. |
| mobile /playbook has exactly one primary action in the header | pass | primary=1 |
| mobile /playbook sidebar is collapsed behind a menu button | pass |  |
| mobile /thesis renders with title in the first fold | pass | Market thesis |
| mobile /thesis has no horizontal overflow | pass | overflow 0px |
| mobile /thesis states its purpose in one line | pass | Where to spend the first weeks, ranked by what can be evaluated today. |
| mobile /thesis has exactly one primary action in the header | pass | primary=1 |
| mobile /thesis sidebar is collapsed behind a menu button | pass |  |
| mobile /experiments renders with title in the first fold | pass | Revenue experiments |
| mobile /experiments has no horizontal overflow | pass | overflow 0px |
| mobile /experiments states its purpose in one line | pass | Thresholds are set before the result. No result, no recommendation. |
| mobile /experiments has exactly one primary action in the header | pass | primary=1 |
| mobile /experiments sidebar is collapsed behind a menu button | pass |  |
| mobile /missions renders with title in the first fold | pass | Customer missions |
| mobile /missions has no horizontal overflow | pass | overflow 0px |
| mobile /missions states its purpose in one line | pass | Paste a public GitHub repository; the mission builds itself. |
| mobile /missions sidebar is collapsed behind a menu button | pass |  |
| mobile /missions/fleetdm-fleet renders with title in the first fold | pass | Fleet |
| mobile /missions/fleetdm-fleet has no horizontal overflow | pass | overflow 0px |
| mobile /missions/fleetdm-fleet states its purpose in one line | pass | fleetdm/fleet @ 722ead9 |
| mobile /missions/fleetdm-fleet has exactly one primary action in the header | pass | primary=1 |
| mobile /missions/fleetdm-fleet sidebar is collapsed behind a menu button | pass |  |
| mobile /lab renders with title in the first fold | pass | Proof-of-value lab |
| mobile /lab has no horizontal overflow | pass | overflow 0px |
| mobile /lab states its purpose in one line | pass | Follow one change into production. Run it, fix it, run it again. |
| mobile /lab has exactly one primary action in the header | pass | primary=1 |
| mobile /lab sidebar is collapsed behind a menu button | pass |  |
| mobile /clinic renders with title in the first fold | pass | Integration clinic |
| mobile /clinic has no horizontal overflow | pass | overflow 0px |
| mobile /clinic states its purpose in one line | pass | Sort it, reproduce it, then fix it or hand engineering a case. |
| mobile /clinic has exactly one primary action in the header | pass | primary=1 |
| mobile /clinic sidebar is collapsed behind a menu button | pass |  |
| mobile /rooms renders with title in the first fold | pass | Evaluation decision rooms |
| mobile /rooms has no horizontal overflow | pass | overflow 0px |
| mobile /rooms states its purpose in one line | pass | 1 active evaluation · 0 draft. Drafts are preparation and are not counted. |
| mobile /rooms has exactly one primary action in the header | pass | primary=1 |
| mobile /rooms sidebar is collapsed behind a menu button | pass |  |
| mobile /rooms/room-sim-orders renders with title in the first fold | pass | Sample account (simulated) |
| mobile /rooms/room-sim-orders has no horizontal overflow | pass | overflow 0px |
| mobile /rooms/room-sim-orders states its purpose in one line | pass | An evaluation in progress, with criteria the customer agreed. |
| mobile /rooms/room-sim-orders has exactly one primary action in the header | pass | primary=1 |
| mobile /rooms/room-sim-orders sidebar is collapsed behind a menu button | pass |  |
| mobile /trust renders with title in the first fold | pass | Trust center |
| mobile /trust has no horizontal overflow | pass | overflow 0px |
| mobile /trust states its purpose in one line | pass | What is read, where it goes, and what the public pages leave unanswered. |
| mobile /trust has exactly one primary action in the header | pass | primary=1 |
| mobile /trust sidebar is collapsed behind a menu button | pass |  |
| mobile /desk?d=deal-sim-orders renders with title in the first fold | pass | Commercial desk |
| mobile /desk?d=deal-sim-orders has no horizontal overflow | pass | overflow 0px |
| mobile /desk?d=deal-sim-orders states its purpose in one line | pass | List prices only. Anything else waits for the founder. |
| mobile /desk?d=deal-sim-orders has exactly one primary action in the header | pass | primary=1 |
| mobile /desk?d=deal-sim-orders sidebar is collapsed behind a menu button | pass |  |
| mobile /adoption renders with title in the first fold | pass | Adoption and expansion |
| mobile /adoption has no horizontal overflow | pass | overflow 0px |
| mobile /adoption states its purpose in one line | pass | Install to renewal, with the rule behind every flag. |
| mobile /adoption has exactly one primary action in the header | pass | primary=1 |
| mobile /adoption sidebar is collapsed behind a menu button | pass |  |
| mobile /loop renders with title in the first fold | pass | Feedback loop |
| mobile /loop has no horizontal overflow | pass | overflow 0px |
| mobile /loop states its purpose in one line | pass | What blocks a sale, traced to the product change that would unblock it. |
| mobile /loop has exactly one primary action in the header | pass | primary=1 |
| mobile /loop sidebar is collapsed behind a menu button | pass |  |
| mobile /sources renders with title in the first fold | pass | Sources and coverage |
| mobile /sources has no horizontal overflow | pass | overflow 0px |
| mobile /sources states its purpose in one line | pass | What is real, what is simulated, what is blocked, and where every fact came from. |
| mobile /sources sidebar is collapsed behind a menu button | pass |  |
| sidebar groups workspaces by journey | pass |  |
| sidebar lists 14 destinations | pass |  |
| sidebar navigates | pass |  |
| sidebar marks the current page | pass |  |
| command palette finds an account | pass |  |
| command palette navigates with Enter | pass |  |
| unofficial candidate work is stated in the sidebar | pass |  |
| outbound is shown as disabled | pass |  |
| mobile menu opens the workspace list | pass |  |
| mobile menu navigates and closes | pass |  |
| live: a draft room does not count as an active evaluation | pass | 0 |
| live: registered, retained and paying read unavailable, not zero | pass |  |
| live room says it is a draft and not an evaluation | pass |  |
| marking the room active moves the count to 1 | pass | 1 |
| returning it to draft moves the count back to 0 | pass |  |
| demo: one active evaluation, simulated | pass |  |
| lab is labelled a local simulator before anything runs | pass |  |
| lab graph has four connected nodes | pass |  |
| run produces a finding with cited evidence | pass |  |
| finding carries a simulator badge | pass |  |
| graph marks nodes at risk and a failing path | pass |  |
| pipeline shows finding and decision | pass |  |
| primary action advances to the fix | pass |  |
| applying the fix shows the code diff | pass |  |
| rerun with the fix clears the finding and keeps unknowns | pass |  |
| before and after remediation are shown side by side with figures | pass |  |
| clicking a graph node filters runtime evidence to it | pass |  |
| run history is append-only (2 runs) | pass | s.  RUN HISTORY 2 · NEVER OVERWRITTEN  1 Dec 11:11:42 · c7e41d8 no supported finding 1 Dec 11:11:41 · a3f9c12 finding  engine: local simulator (not proofline, n |
| explanations for three audiences | pass |  |
| lab scenario iam raises a finding | pass |  |
| lab scenario network raises a finding | pass |  |
| lab scenario migration raises a finding | pass |  |
| lab scenario secret raises a finding | pass |  |
| lab runs persist after reload | pass |  |
| stored runs carry the simulator engine label | pass |  |
| clinic terminal is labelled simulated and starts failing | pass |  |
| clinic lists 11 cases | pass |  |
| toggling the setup changes the output | pass |  |
| run is recorded and the case resolves | pass |  |
| engineering case drawer is reproducible text | pass |  |
| customer reply is a draft and nothing is sent | pass |  |
| clinic state persists after reload | pass |  |
| filter narrows the case list | pass |  |
| three real missions as cards | pass |  |
| missions page leads with one primary action: analyse a repository | pass |  |
| a malformed address is refused with a reason | pass |  |
| discover ranks the scanned dataset (23 repositories without a mission) | pass |  |
| manual mission validates | pass |  |
| live scan of a public repository builds a mission automatically | pass | Code review only. No Terraform in this repository. Only exact-commit code review would apply, with no cloud connection. |
| the built mission opens with its verdict and scan date | pass |  |
| scanning the same repository again returns the existing mission | pass |  |
| scan endpoint refuses a bad address | pass |  |
| mission shows a topology from observed data and marks running state unread | pass |  |
| clicking a tile opens evidence with risks labelled as hypotheses | pass |  |
| delivery node links to workflow files at the recorded commit | pass |  |
| committee map has five people, none identified | pass |  |
| persona drawer has discovery questions | pass |  |
| timeline lists real infrastructure changes with links | pass |  |
| log entry is added to the timeline | pass |  |
| discovery lists unknowns and assumptions | pass |  |
| mission log persists | pass |  |
| EKS limit is flagged on the topology | pass |  |
| room shows readiness, progress, alignment and a criteria board | pass |  |
| criteria counts are exact (5 passed, 1 not met, 1 blocked, 1 unverified) | pass |  |
| verdict is Not met | pass |  |
| changing a criterion updates the board | pass |  |
| readiness ring recalculates | pass |  |
| report drawer separates demonstrated from unresolved | pass |  |
| evidence entries keep their basis labels | pass |  |
| #report link opens the report | pass |  |
| desk shows milestones, pricing comparison, calculator and timeline | pass |  |
| published list prices are exact (annual) | pass |  |
| first year at list is 12 × Team annual | pass |  |
| billing toggle switches to monthly prices | pass |  |
| return figures match the arithmetic (21,120 and 6,336) | pass |  |
| moving a slider recalculates (7 incidents → $22,440) | pass | $22,440 |
| packaging request waits for the founder | pass |  |
| proposal is a draft that cannot be sent | pass |  |
| alignment changes on click | pass |  |
| live desk shows zero cases and invents no forecast | pass |  |
| adoption shows four separate measures and a lifecycle matrix | pass |  |
| demo measures: 5 registered, 1 evaluating, 3 retained, 2 paying | pass |  |
| organisation drawer shows the rule behind each flag | pass |  |
| live adoption invents nothing | pass |  |
| loop draws signals → priorities → impact | pass |  |
| live loop says there is no customer feedback yet | pass |  |
| priority drawer has evidence with sources and an engineering issue | pass |  |
| PR #75 is not claimed: author named, ownership not verified | pass |  |
| second contribution is the CLI job summary, local and not submitted | pass |  |
| capture validates | pass |  |
| founder room is a decision board with four columns | pass |  |
| approving a decision moves the card | pass |  |
| a decided card asks for its outcome | pass |  |
| bring-a-decision requires a recommendation | pass |  |
| demo founder room surfaces the pending packaging approval | pass |  |
| roadmap has three phases and 21 milestones | pass |  |
| milestone inspector shows measure, evidence and gate | pass |  |
| starting a milestone updates its status | pass |  |
| dependencies are shown and navigable | pass |  |
| thesis leads with the constraint and an opportunity map | pass |  |
| clicking a bubble selects that segment | pass |  |
| segment evidence keeps basis labels and sources | pass |  |
| positioning matrix has 7 rows attributed to Proofline's own pages | pass |  |
| founder essay is summarised and linked | pass |  |
| verdict is recorded | pass |  |
| live experiments have no results and no recommendation | pass |  |
| demo experiments show a call only for concluded results | pass |  |
| experiment drawer has threshold, method and result inputs | pass |  |
| trust diagram is interactive with sources | pass |  |
| security questions are listed as open, not answered by guesswork | pass |  |
| no certification is claimed | pass |  |
| sources separates real, simulated and blocked | pass |  |
| unread research is disclosed | pass |  |
| 20 requirement lines | pass |  |
| T2 names the CLI job-summary patch | pass |  |
| source register links out | pass | 40 |
| audit log recorded this session's changes | pass |  |
| walkthrough starts on a real account | pass |  |
| walkthrough reaches the demo report and switches environment | pass |  |
| API rejects simulated records in the live workspace | pass | 400 |
| API rejects an invalid room status | pass | 400 |
| live workspace holds no simulated mission, org or deal | pass |  |
| no send endpoint exists | pass |  |
| no console or page errors across the run | pass |  |
