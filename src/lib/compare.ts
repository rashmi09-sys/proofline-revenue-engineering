/**
 * Side-by-side comparison of code reviewers on the same pull requests.
 * Figures are computed only from imported rows. Nothing here judges severity or decides who "won":
 * it counts what the customer's own team did with each finding.
 */
export const OUTCOMES = ["fixed", "dismissed", "open"] as const;
export type Outcome = (typeof OUTCOMES)[number];
export interface Finding { pr: string; reviewer: string; file: string; line: number; title: string; outcome: Outcome }
export interface Timing { pr: string; reviewer: string; reviewedAt: string; mergedAt: string }
export interface Comparison {
  id: string; name: string; source: string; importedAt: string;
  /** customer: rows imported from a real evaluation. simulated: invented rows, demo workspace only. */
  basis: "customer" | "simulated";
  findings: Finding[]; timings: Timing[];
}
export const CSV_HEADER = "pr,reviewer,file,line,title,outcome,reviewed_at,merged_at";
export const CSV_TEMPLATE = `${CSV_HEADER}\n101,Proofline,infra/ecs/service.tf,42,Desired count exceeds database connection limit,fixed,2026-01-12T09:10:00Z,2026-01-12T15:40:00Z\n101,Existing reviewer,infra/ecs/service.tf,44,Scaling change may exhaust connections,fixed,2026-01-12T09:02:00Z,2026-01-12T15:40:00Z\n102,Existing reviewer,src/api/handler.ts,18,Prefer const over let,dismissed,2026-01-13T11:00:00Z,2026-01-13T12:30:00Z\n`;
export const LIMITS = { rows: 5000, chars: 600_000, reviewers: 6, field: 300, near: 3 };

const SYN: Record<string, Outcome> = {
  fixed: "fixed", accepted: "fixed", resolved: "fixed", addressed: "fixed", applied: "fixed",
  dismissed: "dismissed", rejected: "dismissed", ignored: "dismissed", "false positive": "dismissed", wontfix: "dismissed", "won't fix": "dismissed", noise: "dismissed",
  open: "open", pending: "open", unresolved: "open", "": "open",
};
const clip = (v: unknown) => String(v ?? "").trim().slice(0, LIMITS.field);
const iso = (v: unknown): string => { const s = clip(v); if (!s) return ""; const t = Date.parse(s); return Number.isFinite(t) ? new Date(t).toISOString() : "!"; };

/** Minimal RFC 4180 reader: quoted fields, doubled quotes, commas and newlines inside quotes. */
export function readCsv(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], cell = "", q = false;
  const s = text.replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) { if (ch === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && s[i + 1] === "\n") i++; row.push(cell); cell = ""; if (row.some((c) => c.trim())) rows.push(row); row = []; }
    else cell += ch;
  }
  row.push(cell); if (row.some((c) => c.trim())) rows.push(row);
  return rows;
}

export interface Parsed { findings: Finding[]; timings: Timing[]; errors: string[]; rows: number }
/** Accepts CSV with the documented header, or a JSON array of objects with the same keys. */
export function parseImport(text: string): Parsed {
  const out: Parsed = { findings: [], timings: [], errors: [], rows: 0 };
  if (typeof text !== "string" || !text.trim()) { out.errors.push("Nothing to import"); return out; }
  if (text.length > LIMITS.chars) { out.errors.push(`The file is larger than ${Math.round(LIMITS.chars / 1000)} kB`); return out; }
  let records: Record<string, unknown>[];
  if (/^\s*[[{]/.test(text)) {
    try { const j = JSON.parse(text) as unknown; const arr = Array.isArray(j) ? j : (j as { findings?: unknown }).findings; if (!Array.isArray(arr)) throw new Error(); records = arr.filter((r) => r && typeof r === "object") as Record<string, unknown>[]; }
    catch { out.errors.push("The JSON could not be read. Expected an array of findings."); return out; }
  } else {
    const rows = readCsv(text);
    const head = (rows.shift() ?? []).map((h) => h.trim().toLowerCase().replace(/\s+/g, "_"));
    const missing = ["pr", "reviewer", "outcome"].filter((k) => !head.includes(k));
    if (missing.length) { out.errors.push(`Missing column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}. The first line must be: ${CSV_HEADER}`); return out; }
    records = rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
  }
  if (records.length > LIMITS.rows) { out.errors.push(`More than ${LIMITS.rows} rows. Import a smaller sample.`); return out; }
  out.rows = records.length;
  const seen = new Set<string>(), timed = new Set<string>(), reviewers = new Set<string>();
  records.forEach((r, i) => {
    const n = i + 2, pr = clip(r.pr).replace(/^#/, ""), reviewer = clip(r.reviewer);
    const fail = (why: string) => { if (out.errors.length < 8) out.errors.push(`Row ${n}: ${why}`); else if (out.errors.length === 8) out.errors.push("Further rows were skipped too."); };
    if (!pr || !reviewer) return fail("pr and reviewer are required");
    const outcome = SYN[clip(r.outcome).toLowerCase()];
    if (!outcome) return fail(`unknown outcome "${clip(r.outcome)}" (use fixed, dismissed or open)`);
    const reviewedAt = iso(r.reviewed_at ?? r.reviewedAt), mergedAt = iso(r.merged_at ?? r.mergedAt);
    if (reviewedAt === "!" || mergedAt === "!") return fail("a date could not be read (use ISO 8601)");
    reviewers.add(reviewer);
    if (reviewers.size > LIMITS.reviewers) return fail(`more than ${LIMITS.reviewers} reviewers`);
    const line = Math.max(0, Math.floor(Number(r.line)) || 0), file = clip(r.file), title = clip(r.title);
    const key = [pr, reviewer, file, line, title.toLowerCase()].join("|");
    if (file || title) { if (seen.has(key)) return fail("duplicate finding"); seen.add(key); out.findings.push({ pr, reviewer, file, line, title, outcome }); }
    if (reviewedAt && mergedAt && !timed.has(`${pr}|${reviewer}`)) {
      if (Date.parse(mergedAt) < Date.parse(reviewedAt)) return fail("merged before it was reviewed");
      timed.add(`${pr}|${reviewer}`); out.timings.push({ pr, reviewer, reviewedAt, mergedAt });
    }
  });
  if (!out.findings.length && !out.errors.length) out.errors.push("No findings were found in the file");
  return out;
}

/** Two findings overlap when different reviewers flag the same file within a few lines on the same pull request. */
export const overlaps = (a: Finding, b: Finding) =>
  a.reviewer !== b.reviewer && a.pr === b.pr && a.file === b.file && (a.line && b.line ? Math.abs(a.line - b.line) <= LIMITS.near : a.line === b.line);

export interface ReviewerStats {
  name: string; prs: number; findings: number; fixed: number; dismissed: number; open: number;
  overlapping: number; unique: number; uniqueFixed: number; uniqueFixedList: Finding[];
  medianHours: number | null; timedPrs: number;
}
export interface Summary { prs: number; reviewers: ReviewerStats[]; sharedIssues: number }
const median = (xs: number[]) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

export function summarise(c: Pick<Comparison, "findings" | "timings">): Summary {
  const names = [...new Set([...c.findings.map((f) => f.reviewer), ...c.timings.map((t) => t.reviewer)])];
  const reviewers = names.map((name) => {
    const mine = c.findings.filter((f) => f.reviewer === name);
    const both = mine.filter((f) => c.findings.some((g) => overlaps(f, g)));
    const only = mine.filter((f) => !both.includes(f));
    const times = c.timings.filter((t) => t.reviewer === name).map((t) => (Date.parse(t.mergedAt) - Date.parse(t.reviewedAt)) / 3_600_000);
    const count = (o: Outcome) => mine.filter((f) => f.outcome === o).length;
    const uniqueFixedList = only.filter((f) => f.outcome === "fixed");
    return { name, prs: new Set(mine.map((f) => f.pr)).size, findings: mine.length, fixed: count("fixed"), dismissed: count("dismissed"), open: count("open"), overlapping: both.length, unique: only.length, uniqueFixed: uniqueFixedList.length, uniqueFixedList, medianHours: median(times), timedPrs: times.length };
  });
  return { prs: new Set([...c.findings.map((f) => f.pr), ...c.timings.map((t) => t.pr)]).size, reviewers, sharedIssues: sharedPlaces(c.findings) };
}
/** Number of places flagged by more than one reviewer, counted once per place. */
function sharedPlaces(findings: Finding[]): number {
  const groups: Finding[][] = [];
  for (const f of findings) { if (!findings.some((g) => overlaps(f, g))) continue; const g = groups.find((grp) => grp.some((x) => x.pr === f.pr && x.file === f.file && (x.line && f.line ? Math.abs(x.line - f.line) <= LIMITS.near : x.line === f.line))); if (g) g.push(f); else groups.push([f]); }
  return groups.length;
}
export const hours = (h: number | null) => (h === null ? "Not imported" : h < 1 ? `${Math.round(h * 60)} min` : h < 48 ? `${h.toFixed(1)} h` : `${(h / 24).toFixed(1)} d`);
export const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "—");

/** Plain-text summary a buyer can paste into their own decision note. States only counts. */
export function summaryText(c: Comparison, s: Summary = summarise(c)): string {
  const head = c.basis === "simulated" ? "SIMULATED EXAMPLE. Invented rows, not a measurement." : `Measured from imported results. Source: ${c.source || "not stated"}.`;
  const lines = s.reviewers.map((r) => `${r.name}: ${r.findings} findings on ${r.prs} pull requests. ${r.fixed} fixed, ${r.dismissed} dismissed, ${r.open} open. ${r.overlapping} also raised by another reviewer, ${r.unique} raised by this reviewer alone (${r.uniqueFixed} of those fixed). Median review-to-merge: ${hours(r.medianHours)}${r.timedPrs ? ` over ${r.timedPrs} pull requests` : ""}.`);
  return [`${c.name}`, head, `${s.prs} pull requests compared.`, ...lines, "Counts only. Severity is not judged, and a small sample proves little."].join("\n");
}
/** Shape check used by the reducer so a comparison can only be stored if it is well formed. */
export function checkComparison(x: Record<string, unknown>): string | null {
  const str = (v: unknown, max = LIMITS.field) => typeof v === "string" && v.length <= max;
  if (!str(x.id, 80) || !str(x.name, 120) || !str(x.source) || !str(x.importedAt, 40)) return "A comparison needs a name, a source and a date";
  if (x.basis !== "customer" && x.basis !== "simulated") return "Unknown basis";
  if (!Array.isArray(x.findings) || !Array.isArray(x.timings) || x.findings.length > LIMITS.rows || x.timings.length > LIMITS.rows) return "Findings are missing or too many";
  if (!x.findings.length) return "A comparison needs at least one finding";
  for (const f of x.findings as Record<string, unknown>[]) if (!f || !str(f.pr) || !str(f.reviewer) || !str(f.file) || !str(f.title) || typeof f.line !== "number" || !Number.isFinite(f.line) || !OUTCOMES.includes(f.outcome as Outcome)) return "A finding is malformed";
  for (const t of x.timings as Record<string, unknown>[]) if (!t || !str(t.pr) || !str(t.reviewer) || !str(t.reviewedAt, 40) || !str(t.mergedAt, 40) || !Number.isFinite(Date.parse(t.reviewedAt as string)) || !Number.isFinite(Date.parse(t.mergedAt as string))) return "A timing is malformed";
  if (new Set((x.findings as Finding[]).map((f) => f.reviewer)).size > LIMITS.reviewers) return "Too many reviewers";
  return null;
}
