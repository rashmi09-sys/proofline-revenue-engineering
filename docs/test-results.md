# Test results

Run on 29 November 2026 against a production build (`next build`, `next start`).

## Automated tests

`npm test`: 37 of 37 passed (Vitest, 2 files).

- `tests/core.test.ts` (27): dataset integrity and link shape, scoring bounds and ordering, the local adapter on the fixture and on a real recorded diff, every reducer mutation including rejections, risk flags, forecast ordering, customer health, outreach evidence, plan targets, report disclaimers.
- `tests/integrations.test.ts` (10): GitHub client parsing, infrastructure-file filter, rate-limit handling with reset time, fallback to snapshot, 404 not masked, demo mode makes no network call; file storage seed, concurrent writes and reload; Supabase backend, Proofline client and LLM pass, each against a mock.

`npx tsc --noEmit`: clean. `next build`: clean, 13 routes.

## Browser QA

`docs/browser-qa.mjs`, headless Chrome driven by Puppeteer: 112 of 112 checks passed. Desktop at 1440 by 900, mobile at 390 by 844.

| Check | Result | Detail |
|---|---|---|
| desktop / renders, no page overflow | pass | overflow 0 |
| desktop /discovery renders, no page overflow | pass | overflow 0 |
| desktop /accounts/fleetdm-fleet renders, no page overflow | pass | overflow 0 |
| desktop /evaluations renders, no page overflow | pass | overflow 0 |
| desktop /outreach renders, no page overflow | pass | overflow 0 |
| desktop /pipeline renders, no page overflow | pass | overflow 0 |
| desktop /customers renders, no page overflow | pass | overflow 0 |
| desktop /plan renders, no page overflow | pass | overflow 0 |
| desktop /brief renders, no page overflow | pass | overflow 0 |
| desktop /transparency renders, no page overflow | pass | overflow 0 |
| nav has 9 items | pass | /,/discovery,/evaluations,/outreach,/pipeline,/customers,/plan,/brief,/transparency |
| nav → / | pass |  |
| nav → /discovery | pass |  |
| nav → /evaluations | pass |  |
| nav → /outreach | pass |  |
| nav → /pipeline | pass |  |
| nav → /customers | pass |  |
| nav → /plan | pass |  |
| nav → /brief | pass |  |
| nav → /transparency | pass |  |
| command center exposes linked metrics | pass | 33 links |
| all command-center links resolve 200 | pass |  |
| metric → filtered evaluations | pass |  |
| discovery lists 26 accounts | pass |  |
| search filters to Fleet | pass |  |
| empty state on no match | pass |  |
| clearing search restores all rows | pass |  |
| signal filter narrows list | pass | 14 rows |
| type filter combines | pass | 4 rows |
| sort by AWS resources | pass | Fleet |
| dataset CSV has 26 rows + header | pass |  |
| row opens account workspace | pass |  |
| account section: Why Proofline for this account | pass |  |
| account section: Infrastructure intelligence | pass |  |
| account section: Recent infrastructure changes | pass |  |
| account section: Pain hypotheses | pass |  |
| account section: Objection handling | pass |  |
| account section: Qualification | pass |  |
| account section: Commercial opportunity | pass |  |
| account section: Buying committee | pass |  |
| account has source links | pass | 30 external links |
| contact validation | pass |  |
| contact URL validation | pass |  |
| contact persisted server-side | pass |  |
| contact survives reload | pass |  |
| contact removed | pass |  |
| unknown account shows empty state | pass |  |
| 404 page | pass |  |
| 9 stage columns | pass |  |
| deal drawer opens | pass |  |
| note persisted | pass |  |
| next step saved on blur | pass |  |
| notes saved on blur | pass |  |
| stage change via select persists + logs activity | pass |  |
| plan change persists | pass |  |
| Escape closes drawer | pass |  |
| drag and drop moves card and persists | pass | payload sim-1 |
| moved card renders in new column after reload | pass |  |
| real-only filter hides simulated | pass |  |
| at-risk filter | pass | 6 cards |
| qualified filter from metric link | pass |  |
| evaluation: empty input error | pass |  |
| evaluation: invalid repo error state | pass |  |
| evaluation: demo-mode unknown repo error | pass |  |
| retry keeps error visible | pass |  |
| evaluation: real repo from snapshot | pass |  |
| real diff rendered + questions raised | pass |  |
| fixture change raises capacity question | pass |  |
| evaluation saved | pass |  |
| criteria + readiness toggles persist | pass |  |
| readiness shown | pass |  |
| evaluation status persists | pass |  |
| impact recalculates | pass |  |
| report preview + download link | pass |  |
| evaluation deep link survives reload | pass |  |
| account → evaluation deep link auto-inspects | pass |  |
| live mode: failure falls back to snapshot with a notice (or live succeeds) | pass | GitHub answered 401 |
| live mode: unknown repo without snapshot shows error | pass |  |
| outreach empty state | pass |  |
| 7 message types | pass |  |
| all 7 message types generate with account evidence | pass |  |
| send button disabled | pass |  |
| no send endpoint | pass |  |
| draft saved pending approval with edit | pass |  |
| command center surfaces pending approval | pass |  |
| approve persists; still unsent | pass |  |
| draft delete persists | pass |  |
| customers listed, all simulated | pass |  |
| onboarding toggle persists | pass |  |
| feedback persists | pass |  |
| feedback reaches founder brief | pass |  |
| daily brief view | pass |  |
| weekly brief answers six questions | pass |  |
| 15 milestones in 4 phases | pass |  |
| milestone status + progress persist | pass |  |
| plan survives reload; dependency turns done | pass |  |
| mobile / no horizontal page overflow | pass | overflow 0 |
| mobile /discovery no horizontal page overflow | pass | overflow 0 |
| mobile /accounts/fleetdm-fleet no horizontal page overflow | pass | overflow 0 |
| mobile /evaluations no horizontal page overflow | pass | overflow 0 |
| mobile /outreach no horizontal page overflow | pass | overflow 0 |
| mobile /pipeline no horizontal page overflow | pass | overflow 0 |
| mobile /customers no horizontal page overflow | pass | overflow 0 |
| mobile /plan no horizontal page overflow | pass | overflow 0 |
| mobile /brief no horizontal page overflow | pass | overflow 0 |
| mobile /transparency no horizontal page overflow | pass | overflow 0 |
| mobile nav hidden by default | pass |  |
| mobile menu opens | pass |  |
| mobile menu navigates and closes | pass |  |
| mobile: move deal via stage select | pass |  |
| reset restores seed | pass |  |
| no unexpected console or page errors (deliberate 400/404 probes excluded) | pass |  |

## What these runs do not cover

- **Drag and drop** was tested by dispatching the browser's drag events from script, which exercises the application's handlers. It was not tested with a physical pointer drag. The stage selector in the deal drawer is the tested alternative and the only route on touch screens.
- **Live GitHub API.** The build sandbox cannot reach api.github.com as an ordinary client: the live request came back 401 and the application fell back to the recorded snapshot with a notice, which is the designed recovery. A successful live read has not been observed. Turn demo mode off after deploying and inspect one repository to confirm it.
- **Supabase, the Proofline API and the LLM pass** ran against mocks only. No credentials were available.
- **Vercel.** The configuration is included and the build passes; nothing was deployed.
- **Browsers.** Chrome only. Firefox and Safari were not run.
- **Screenshots** were reviewed by eye for the command center, discovery, account, pipeline drawer, evaluation detail and founder brief on desktop, and the command center and deal drawer on mobile. Four defects were found and fixed (number spacing, misaligned metric tiles, an overflowing resource label, a crowded score label). The other pages passed the scripted overflow check but were not each inspected visually.
