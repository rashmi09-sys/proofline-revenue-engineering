# Test results

Run on 1 December 2026 against a production build (`next build`, `next start`).

## Automated

- `npx vitest run`: **56 of 56** passed, in 2 files.
  - `tests/lab.test.ts` (20): each of the five scenarios raises a finding on the change, clears on the fix and is clean on the base; findings cite code and recorded infrastructure; the connection arithmetic; the evaluators react to file and snapshot content, not to the variant name; the line diff.
  - `tests/workspace.test.ts` (36): the live workspace holds no simulated or invented record; no real company appears in the demo journey; mission figures match the scanned dataset; reducer validation; room, experiment, adoption and ROI rules; all eleven clinic cases; generated documents; content integrity; access key, rate limit, file storage with concurrent writes, Supabase against a mock.
- `node --test contrib/ci-summary/test/*.test.mjs`: **7 of 7** passed.
- `npx tsc --noEmit`: clean. `next build`: clean, 23 routes including the API.

## Browser

`docs/qa/browser-qa.mjs` and `docs/qa/locked-mode-qa.mjs`, headless Chrome through Puppeteer, at 1440 by 900 and 390 by 844: **{sum(r['pass'] for r in allr)} of {len(allr)}** checks passed.

| Check | Result | Detail |
|---|---|---|
| desktop / renders without page overflow | pass | overflow 0 |
| desktop /founder renders without page overflow | pass | overflow 0 |
| desktop /playbook renders without page overflow | pass | overflow 0 |
| desktop /thesis renders without page overflow | pass | overflow 0 |
| desktop /experiments renders without page overflow | pass | overflow 0 |
| desktop /missions renders without page overflow | pass | overflow 0 |
| desktop /missions/fleetdm-fleet renders without page overflow | pass | overflow 0 |
| desktop /lab renders without page overflow | pass | overflow 0 |
| desktop /clinic renders without page overflow | pass | overflow 0 |
| desktop /rooms renders without page overflow | pass | overflow 0 |
| desktop /rooms/room-fleetdm-fleet renders without page overflow | pass | overflow 0 |
| desktop /trust renders without page overflow | pass | overflow 0 |
| desktop /desk renders without page overflow | pass | overflow 0 |
| desktop /adoption renders without page overflow | pass | overflow 0 |
| desktop /loop renders without page overflow | pass | overflow 0 |
| desktop /sources renders without page overflow | pass | overflow 0 |
| navigation lists 14 workspaces | pass | / /founder /playbook /thesis /experiments /missions /lab /clinic /rooms /trust / |
| nav → / | pass |  |
| nav → /founder | pass |  |
| nav → /playbook | pass |  |
| nav → /thesis | pass |  |
| nav → /experiments | pass |  |
| nav → /missions | pass |  |
| nav → /lab | pass |  |
| nav → /clinic | pass |  |
| nav → /rooms | pass |  |
| nav → /trust | pass |  |
| nav → /desk | pass |  |
| nav → /adoption | pass |  |
| nav → /loop | pass |  |
| nav → /sources | pass |  |
| live: three funnel measures read unavailable, never an invented number | pass |  |
| demo: banner states everything is simulated | pass |  |
| environment choice survives reload | pass |  |
| every mission-control link resolves | pass | 19 links |
| three real missions listed | pass |  |
| mission creation: company required | pass |  |
| mission creation: repository format checked | pass |  |
| mission creation: reason required | pass |  |
| mission created and opened | pass |  |
| decision room opened from a new mission, with no criteria and no verdict | pass |  |
| Fleet mission: observed evidence links to the repository at a commit | pass | 16 external links |
| Fleet mission: incidents not invented; risks marked as hypotheses | pass |  |
| lens switch changes what the person judges and the questions | pass |  |
| unknown answered: persisted and tagged customer-stated | pass |  |
| assumption updated after a conversation | pass |  |
| mission edits survive reload | pass |  |
| unknown mission: empty state | pass |  |
| lab is labelled a local simulator, not Proofline | pass |  |
| eight connected stages shown | pass |  |
| finding empty state before a run | pass |  |
| lab connections: run shows loading then a finding with cited evidence | pass |  |
| lab connections: 197 available against 340 needed | pass |  |
| diff viewer switches to side by side | pass |  |
| lab connections: fix applied, result cleared until rerun | pass |  |
| lab connections: rerun after fix clears the finding; both runs kept | pass |  |
| lab iam: run shows loading then a finding with cited evidence | pass |  |
| lab iam: fix applied, result cleared until rerun | pass |  |
| lab iam: rerun after fix clears the finding; both runs kept | pass |  |
| lab network: run shows loading then a finding with cited evidence | pass |  |
| lab network: fix applied, result cleared until rerun | pass |  |
| lab network: rerun after fix clears the finding; both runs kept | pass |  |
| lab migration: run shows loading then a finding with cited evidence | pass |  |
| lab migration: fix applied, result cleared until rerun | pass |  |
| lab migration: rerun after fix clears the finding; both runs kept | pass |  |
| lab secret: run shows loading then a finding with cited evidence | pass |  |
| lab secret: fix applied, result cleared until rerun | pass |  |
| lab secret: rerun after fix clears the finding; both runs kept | pass |  |
| lab run attached to room as simulated evidence; no criterion changed | pass |  |
| sandbox reset returns to the pull request | pass |  |
| lab API rejects unknown scenario and variant | pass |  |
| lab failure state shown with retry | pass |  |
| retry after failure succeeds | pass |  |
| clinic lists eleven cases | pass | 11 |
| clinic: failure reproduced, fix retested, both runs recorded, case resolved | pass |  |
| clinic: request and response inspection shows the problem document | pass |  |
| clinic: documented limit is not presented as a fault | pass |  |
| clinic: escalation recorded | pass |  |
| clinic: all eleven cases fail as documented and pass after the setup change | pass |  |
| clinic filter by classification | pass |  |
| clinic output is labelled simulated | pass |  |
| room: draft warning and all criteria unverified | pass |  |
| room: passed, blocked, new criterion and blocker persist | pass |  |
| room: report separates demonstrated from unresolved; standing is Blocked | pass |  |
| mission control reflects the blocked customer | pass |  |
| trust: selecting a node shows its documented access | pass |  |
| trust: AWS node lists what is not requested | pass |  |
| trust: claims carry source links | pass | 16 links |
| trust: no invented certification | pass |  |
| trust: question added and answer recorded | pass |  |
| desk live: no case, forecast not invented | pass |  |
| desk: ROI model empty until the customer supplies figures | pass |  |
| desk: ROI arithmetic shown with every assumption | pass |  |
| desk: published price, proposal is a draft | pass |  |
| desk: plan and billing use published prices | pass |  |
| desk: packaging request waits for the founder | pass |  |
| desk: proposal changes only after approval is recorded | pass |  |
| desk state survives reload | pass |  |
| adoption live: nothing tracked, nothing invented | pass |  |
| adoption demo: four separate counts and explained flags | pass |  |
| adoption: each flag states its rule | pass |  |
| adoption: intervention planned and persisted | pass |  |
| loop demo: simulated customer evidence sits beside documented evidence | pass |  |
| demo room: Not met, with one criterion blocked and one failed | pass |  |
| founder room demo: four columns and a pending packaging decision | pass |  |
| loop live: says there is no customer feedback yet | pass |  |
| feedback validation | pass |  |
| feedback needs a source | pass |  |
| feedback captured into its cluster as customer-stated | pass |  |
| PR #75 shown as open, not merged | pass |  |
| experiments live: no results, no recommendation | pass |  |
| experiment: recommendation appears only after a result and sample are entered | pass |  |
| founder room: decision added, decided and outcome tracked | pass |  |
| weekly review logged | pass |  |
| playbook: 21 milestones over 30/60/90 days; status and dependencies update | pass |  |
| sources: requirements matrix, source register and audit history | pass |  |
| walkthrough offered by default | pass |  |
| walkthrough switches to the demo environment for simulated outcomes | pass |  |
| walkthrough covers the ten-step journey in eleven stops | pass | /missions/fleetdm-fleet → /missions/fleetdm-fleet#risks → /missions/fleetdm-flee |
| walkthrough finish returns to live mission control | pass |  |
| workspace load failure shows an error with retry | pass |  |
| retry recovers | pass |  |
| server rejects invalid values with 400 | pass |  |
| write rate limit returns 429 after 90 a minute | pass | 5 limited |
| no send or outbound endpoint exists | pass |  |
| mobile / no horizontal page overflow | pass | overflow 0 |
| mobile /founder no horizontal page overflow | pass | overflow 0 |
| mobile /playbook no horizontal page overflow | pass | overflow 0 |
| mobile /thesis no horizontal page overflow | pass | overflow 0 |
| mobile /experiments no horizontal page overflow | pass | overflow 0 |
| mobile /missions no horizontal page overflow | pass | overflow 0 |
| mobile /missions/fleetdm-fleet no horizontal page overflow | pass | overflow 0 |
| mobile /lab no horizontal page overflow | pass | overflow 0 |
| mobile /clinic no horizontal page overflow | pass | overflow 0 |
| mobile /rooms no horizontal page overflow | pass | overflow 0 |
| mobile /rooms/room-fleetdm-fleet no horizontal page overflow | pass | overflow 0 |
| mobile /trust no horizontal page overflow | pass | overflow 0 |
| mobile /desk no horizontal page overflow | pass | overflow 0 |
| mobile /adoption no horizontal page overflow | pass | overflow 0 |
| mobile /loop no horizontal page overflow | pass | overflow 0 |
| mobile /sources no horizontal page overflow | pass | overflow 0 |
| mobile: navigation collapsed | pass |  |
| mobile: menu navigates and closes | pass |  |
| mobile: lab runs | pass |  |
| no unexpected console or page errors (deliberate error probes excluded) | pass |  |
| locked: API refuses without the key | pass |  |
| locked: API accepts the key header | pass |  |
| locked: lock screen shown instead of data | pass |  |
| locked: wrong key refused | pass |  |
| locked: correct key unlocks the workspace | pass |  |

## Defects found by this testing and fixed

1. **Typing race in numeric fields.** Each keystroke saved to the server; a slow response could overwrite newer input, so a typed 110 could become 10. Numeric fields now commit on blur, and the state provider ignores a server response when a later change is in flight.
2. **Navigation wrapped to four lines** at 1440 px. Labels shortened and kept on one line.
3. **Edge labels overlapped boxes** in the trust center diagram. Flows are now listed under the diagram for the selected box.
4. **Rerun button said Run** after the fix was applied, contradicting the empty state beside it.
5. **Status bar covered a tenth of a phone screen.** Reduced to two items on small screens.
6. **Toasts covered command output.** Moved to the bottom right.
7. Wording: singular and plural counts, a lower-cased 'AWS'.

## What this testing does not establish

- **It ran in headless Chrome in the build workspace, not in your browser.** Your browser cannot reach the machine the app was built on.
- **Screenshots reviewed by eye:** mission control, lab (finding state), Fleet mission, trust center, thesis, clinic, decision room, founder room (demo), and the lab on a phone. The other pages passed the scripted checks, including a page-overflow check at both widths, but were not each inspected visually.
- **Firefox and Safari** were not run.
- **Supabase** was exercised against a mock only; no project was available. Hosted persistence is therefore untested end to end.
- **The lab and the clinic are simulators.** Their tests show the simulators behave as designed. They say nothing about Proofline's real output.
- **The contribution's SARIF reader** was tested on fixtures written from the CLI reference, never on a real file.
- **Nothing was deployed.**
