# Reviewer benchmark: real defects, not planted ones

Status on 2026-12-03: seven cases validated. Proofline and CodeRabbit were run through their free routes on the same pull requests; raw output is in `raw/`, scores in `benchmark.json`. Greptile was installed but posted no review. Bugbot and Claude Code Review were not tested (paid).

Only one thing is judged so far: whether a finding names the defect the maintainers fixed. The other findings are not yet checked for validity.

## Method
1. A case is a change merged into a public open-source repository that introduced a defect, where the
   maintainers later merged a fix whose description names the change that caused it.
2. Ground truth is the maintainers' fix (commit, description and any regression test they added), not my opinion.
3. For each case a pull request is recreated in an isolated fork: base = the parent of the introducing commit,
   head = the introducing commit, original title and description. Nothing is opened against the upstream project.
4. Each reviewer is run on the same pull request with default settings. Its raw output is stored unedited with a timestamp.
5. Each finding is scored against ground truth: hit (names the defect the fix addressed), other valid finding,
   false positive, duplicate. A reviewer with no hit on a case records a miss.
6. A reviewer that could not be accessed is recorded as "not tested".

## Known limits
- The fix is public, so a reviewer with web access or training data past the fix date could know it.
- Some defects only show when two changes interact; those are marked `cross-file` and are harder by nature.
- Seven cases is a small sample. It can show what each reviewer catches; it cannot rank them with confidence.

## Reproduce a case
    git clone --filter=blob:none https://github.com/<repo> && cd <name>
    git diff <base>..<introducing>      # what the reviewer sees
    git show <fix>                      # the maintainers' fix (ground truth)

## Collect and score
    python3 scripts/collect-reviews.py   # stores every bot comment, unedited, in data/benchmark/raw
    python3 scripts/score-benchmark.py   # counts findings; hit judgements are listed in the script with links
