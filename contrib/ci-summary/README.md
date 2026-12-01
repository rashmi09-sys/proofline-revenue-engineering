# Job summary for `proofline ci review`

A local, unsubmitted contribution. **No pull request has been opened for it.**

## Who it is for

An engineer whose pull request check fails with exit code 2 or 4. Today the job log shows a number. The documentation says both are "never a pass", and the reasons for an incomplete review are in the SARIF file, where almost nobody looks. During an evaluation this is the moment a team decides the tool is flaky.

## What it does

`summarize.mjs` reads the exit code and the SARIF file the CLI already writes, and appends a short Markdown summary to the GitHub Actions job summary: what the exit code means, what to do next, each gap with its reason code, and each finding with its location.

```yaml
- name: Proofline review
  id: proofline
  continue-on-error: true
  run: |
    set +e
    proofline ci review --sarif proofline.sarif --annotations
    echo "code=$?" >> "$GITHUB_OUTPUT"
- name: Explain the result
  if: always()
  run: node summarize.mjs --exit "${{ steps.proofline.outputs.code }}" --sarif proofline.sarif
```

It always exits 0 on valid usage, so it never changes whether the job passes. The review's own exit code decides that.

## Decisions

- **A script beside the CLI, not a change inside it.** It can be tried in one repository today without a release. If it proves useful, the natural home is a `--summary` flag on `ci review`.
- **No dependencies and no network.** It reads two inputs and writes text.
- **It repeats the documentation's caveats.** A pass says it is not proof of safety; exits 2 and 4 say "never a pass".
- **It flags a contradiction.** If the exit code is 0 but the document says the review did not complete, the summary says so.

## What I could not verify

I had no Proofline organisation, so I have not seen a real SARIF file from the CLI. The reader uses the field names the CLI reference gives (`invocations[0].executionSuccessful`, `toolExecutionNotifications` with `reasonCode` and `assessmentId`, `results`, `locationStatus`) and accepts `reasonCode`, `assessmentId` and `locationStatus` either directly on the object or under `properties`, since the reference does not say which. The test fixtures are written from that description, not captured. A reviewer with a real file should run it once before trusting the gap table.

## Verified

`node --test test/*.test.mjs`: 7 tests, all passing, on Node 22.

Exit code meanings are from https://proofline.sh/docs/ci/ as read on 1 December 2026.
