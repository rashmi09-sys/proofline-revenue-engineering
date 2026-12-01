import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { EXIT, readSarif, summarize } from "../summarize.mjs";

// Fixtures are written from the field names in the CLI documentation, not captured from Proofline.
const complete = { runs: [{ invocations: [{ executionSuccessful: true, toolExecutionNotifications: [] }], results: [] }] };
const withFinding = { runs: [{ invocations: [{ executionSuccessful: true }], results: [
  { level: "error", message: { text: "Connections run out | before tasks are healthy" }, locations: [{ physicalLocation: { artifactLocation: { uri: "infra/ecs/api.tf" }, region: { startLine: 5 } } }] },
  { level: "warning", message: { text: "Role loses a permission" }, properties: { locationStatus: "NO_VERIFIED_REVIEWED_LOCATION" } },
] }] };
const incomplete = { runs: [{ invocations: [{ executionSuccessful: false, toolExecutionNotifications: [{ message: { text: "Environment orders-prod was not checked" }, properties: { reasonCode: "ENVIRONMENT_NOT_CHECKED", assessmentId: "a1" } }] }], results: [] }] };
const script = fileURLToPath(new URL("../summarize.mjs", import.meta.url));

test("explains every documented exit code and passes only on 0", () => {
  assert.deepEqual(Object.keys(EXIT), ["0", "1", "2", "3", "4"]);
  for (const code of [0, 1, 2, 3, 4]) {
    const md = summarize({ exit: code, sarif: null });
    assert.match(md, new RegExp(`exit ${code}\\)`));
    assert.equal(md.includes("**Passed:"), code === 0);
  }
  assert.match(summarize({ exit: 2, sarif: null }), /never a pass/);
  assert.match(summarize({ exit: 4, sarif: null }), /never a pass/);
});

test("a pass still says it is not proof of safety", () => {
  const md = summarize({ exit: 0, sarif: complete });
  assert.match(md, /does not establish that the change is risk-free/);
  assert.match(md, /absence of findings does not establish/);
});

test("lists gaps with their reason codes on an incomplete review", () => {
  const md = summarize({ exit: 2, sarif: incomplete });
  assert.match(md, /### Gaps/);
  assert.match(md, /\| ENVIRONMENT_NOT_CHECKED \| Environment orders-prod was not checked \|/);
  assert.deepEqual(readSarif(incomplete).gaps[0], { message: "Environment orders-prod was not checked", reasonCode: "ENVIRONMENT_NOT_CHECKED", assessmentId: "a1" });
});

test("lists findings, escapes table characters and marks unverified locations", () => {
  const md = summarize({ exit: 3, sarif: withFinding });
  assert.match(md, /### Findings \(2\)/);
  assert.match(md, /`infra\/ecs\/api\.tf:5`/);
  assert.match(md, /Connections run out \\\| before tasks are healthy/);
  assert.match(md, /\| warning \| no verified location \| Role loses a permission \|/);
});

test("flags a completed exit code that the document contradicts", () => {
  assert.match(summarize({ exit: 0, sarif: incomplete }), /report this mismatch/);
});

test("tolerates a missing or empty document and unknown codes", () => {
  assert.match(summarize({ exit: 4, sarif: null }), /No SARIF document was available/);
  assert.match(summarize({ exit: 1, sarif: {} }), /Not passed: Could not run/);
  assert.match(summarize({ exit: 9, sarif: null }), /Unrecognised exit code 9/);
  assert.deepEqual(readSarif({ runs: [{}] }), { present: true, executionSuccessful: null, gaps: [], results: [] });
});

test("command line: appends to the summary file, never alters the job result, rejects bad usage", () => {
  const dir = mkdtempSync(join(tmpdir(), "ci-summary-"));
  const sarif = join(dir, "p.sarif"), out = join(dir, "summary.md");
  writeFileSync(sarif, JSON.stringify(withFinding)); writeFileSync(out, "earlier step\n");
  execFileSync("node", [script, "--exit", "3", "--sarif", sarif, "--out", out]);
  const text = readFileSync(out, "utf8");
  assert.ok(text.startsWith("earlier step\n## Proofline review"));
  assert.equal(spawnSync("node", [script, "--exit", "4", "--sarif", join(dir, "missing.sarif")], { encoding: "utf8" }).status, 0);
  writeFileSync(sarif, "{not json");
  const broken = spawnSync("node", [script, "--exit", "2", "--sarif", sarif], { encoding: "utf8" });
  assert.equal(broken.status, 0); assert.match(broken.stderr, /not valid JSON/); assert.match(broken.stdout, /Incomplete/);
  assert.equal(spawnSync("node", [script], { encoding: "utf8" }).status, 64);
  assert.equal(spawnSync("node", [script, "--exit", "abc"], { encoding: "utf8" }).status, 64);
});
