#!/usr/bin/env node
// Turns the result of `proofline ci review --sarif FILE` into a GitHub Actions job summary.
//
// Why: the CI check communicates through an exit code (0 to 4) and a SARIF file. Exits 2 and 4
// are "never a pass" but look like infrastructure noise in a job log, and the reasons for an
// incomplete review sit inside the SARIF document where few people look. This puts the meaning
// of the exit code, the gaps and the findings where engineers already read: the job summary.
//
// Usage:  node summarize.mjs --exit "$code" --sarif proofline.sarif [--out "$GITHUB_STEP_SUMMARY"]
// No dependencies. Node 20 or later. It reads two inputs and writes Markdown; it calls nothing.
import { appendFileSync, existsSync, readFileSync } from "node:fs";

/** Meanings from https://proofline.sh/docs/ci/ (read 2026-12-01). */
export const EXIT = {
  0: { state: "Completed", pass: true, meaning: "The review completed with no open finding at or above the threshold. This does not establish that the change is risk-free." },
  1: { state: "Could not run", pass: false, meaning: "Usage, authentication or authorisation error, a persistent rate limit, or the head moved after the job started.", next: "If the message mentions sign-in, check that this job's own `permissions` block includes `id-token: write`. If the head moved, rerun the job." },
  2: { state: "Incomplete", pass: false, meaning: "The review ended without a complete result. This is never a pass.", next: "Read the gaps below. Each names what evidence was missing." },
  3: { state: "Findings at threshold", pass: false, meaning: "The review completed and has an open finding at or above `--fail-on`.", next: "Review the findings below." },
  4: { state: "No result", pass: false, meaning: "Proofline was unreachable, no review existed by the deadline, the review was still running, or `--fail-on` had no finding counts to read. This is never a pass.", next: "Check that the repository is enabled in the GitHub App installation and that the pull request was opened after installation. Then rerun." },
};

const esc = (s) => String(s ?? "").replace(/\|/g, "\\|").replace(/\r?\n/g, " ").trim();

/** Reads the fields the CLI documentation names. Tolerates their absence. */
export function readSarif(doc) {
  const run = doc?.runs?.[0];
  if (!run) return { present: false, executionSuccessful: null, gaps: [], results: [] };
  const inv = run.invocations?.[0] ?? {};
  const gaps = (inv.toolExecutionNotifications ?? []).map((n) => ({
    message: n.message?.text ?? "",
    reasonCode: n.properties?.reasonCode ?? n.reasonCode ?? "",
    assessmentId: n.properties?.assessmentId ?? n.assessmentId ?? "",
  }));
  const results = (run.results ?? []).map((r) => {
    const loc = r.locations?.[0]?.physicalLocation;
    const status = r.properties?.locationStatus ?? r.locationStatus ?? "";
    return {
      level: r.level ?? "warning",
      message: r.message?.text ?? "",
      file: loc?.artifactLocation?.uri ?? "",
      line: loc?.region?.startLine ?? null,
      unverifiedLocation: status === "NO_VERIFIED_REVIEWED_LOCATION",
    };
  });
  return { present: true, executionSuccessful: inv.executionSuccessful ?? null, gaps, results };
}

export function summarize({ exit, sarif }) {
  const code = Number(exit);
  const e = EXIT[code];
  const s = readSarif(sarif);
  const out = ["## Proofline review", ""];
  if (!e) {
    out.push(`**Unrecognised exit code ${exit}.** Treat as not passed.`, "");
  } else {
    out.push(`**${e.pass ? "Passed" : "Not passed"}: ${e.state}** (exit ${code})`, "", e.meaning, "");
    if (e.next) out.push(`**What to do:** ${e.next}`, "");
  }
  if (s.present && s.executionSuccessful === false && code === 0)
    out.push("> The SARIF document reports the review as not complete although the exit code is 0. Treat the result as incomplete and report this mismatch.", "");
  if (s.gaps.length) {
    out.push("### Gaps", "", "| Reason | Detail |", "|---|---|", ...s.gaps.map((g) => `| ${esc(g.reasonCode) || "not given"} | ${esc(g.message)} |`), "");
  }
  if (s.results.length) {
    out.push(`### Findings (${s.results.length})`, "", "| Level | Location | Finding |", "|---|---|---|");
    for (const r of s.results) out.push(`| ${esc(r.level)} | ${r.unverifiedLocation || !r.file ? "no verified location" : `\`${esc(r.file)}${r.line ? ":" + r.line : ""}\``} | ${esc(r.message)} |`);
    out.push("");
  } else if (s.present && e?.pass) out.push("No findings. An absence of findings does not establish that a deployment will succeed.", "");
  if (!s.present) out.push("_No SARIF document was available, so only the exit code is explained._", "");
  return out.join("\n");
}

function main(argv) {
  const arg = (name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
  const exit = arg("--exit");
  if (exit === undefined || !/^\d+$/.test(exit)) { console.error("usage: summarize.mjs --exit CODE [--sarif FILE] [--out FILE]"); return 64; }
  let sarif = null;
  const file = arg("--sarif");
  if (file && existsSync(file)) { try { sarif = JSON.parse(readFileSync(file, "utf8")); } catch { console.error(`summarize: ${file} is not valid JSON; explaining the exit code only`); } }
  const md = summarize({ exit, sarif });
  const target = arg("--out") ?? process.env.GITHUB_STEP_SUMMARY;
  if (target) appendFileSync(target, md + "\n"); else process.stdout.write(md + "\n");
  return 0; // never changes the job's result: the review's own exit code decides that
}
if (import.meta.url === `file://${process.argv[1]}`) process.exit(main(process.argv.slice(2)));
