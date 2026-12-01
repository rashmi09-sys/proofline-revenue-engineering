import type { Ev, Mission, MissionScan, Persona } from "./types";
import { analysePatch } from "./adapter";
import { LENS } from "./missions";
import { U } from "./sources";

/**
 * Automatic account research: reads one public GitHub repository through GitHub's public API and
 * builds a mission from what is there. Everything it states is observed (with a link to the file at
 * the commit read) or inferred by a named rule and labelled as such. It looks nobody up, reads no
 * private data and writes nothing to GitHub.
 */
export class ScanError extends Error { constructor(message: string, public status = 400) { super(message); } }
type F = typeof fetch;
const API = "https://api.github.com", RAW = "https://raw.githubusercontent.com";
const TF_CAP = 400, WF_CAP = 120, RES_CAP = 80;

export function parseRepo(input: string): string {
  const s = input.trim().replace(/^https?:\/\/(www\.)?github\.com\//i, "").split(/[?#]/)[0].replace(/\/+$/, "").replace(/\.git$/, "");
  const [owner, name] = s.split("/");
  if (!owner || !name || !/^[\w.-]+$/.test(owner) || !/^[\w.-]+$/.test(name) || /^\.+$/.test(owner) || /^\.+$/.test(name)) throw new ScanError("Enter a public GitHub repository as owner/name or its github.com address.");
  return `${owner}/${name}`;
}
export const missionIdFor = (repo: string) => repo.toLowerCase().replace(/[^a-z0-9]+/g, "-");

const SIGNALS: [string, RegExp][] = [["terraform apply", /terraform\s+apply|terragrunt\s+(run-all\s+)?apply/], ["terraform plan", /terraform\s+plan/], ["aws-actions/configure-aws-credentials", /aws-actions\/configure-aws-credentials/], ["id-token: write", /id-token:\s*write/], ["docker/build-push-action", /docker\/build-push-action/], ["amazon-ecs-deploy-task-definition", /amazon-ecs-deploy-task-definition|ecs\s+update-service/], ["kubectl", /\bkubectl\b/], ["helm", /\bhelm\s+(upgrade|install)/]];
export function parseWorkflow(file: string, text: string) {
  const name = text.match(/^name:\s*["']?(.+?)["']?\s*$/m)?.[1] ?? file.split("/").pop()!;
  const triggers = ["push", "pull_request", "workflow_dispatch", "schedule", "release", "workflow_call"].filter((t) => new RegExp(`(^|\\s|\\[|,)${t}\\s*(:|,|\\]|$)`, "m").test(text));
  return { file, name: name.slice(0, 80), signals: SIGNALS.filter(([, re]) => re.test(text)).map(([s]) => s), triggers };
}
export function parseTerraform(file: string, text: string) {
  const resources = [...text.matchAll(/^\s*resource\s+"([a-z0-9_]+)"\s+"([^"]+)"/gm)].map((m) => ({ type: m[1], name: m[2], file }));
  const modules = [...text.matchAll(/^\s*source\s*=\s*"([^"]+)"/gm)].map((m) => m[1]).filter((s) => !s.startsWith("."));
  return { resources, modules };
}
const tally = (xs: string[]) => [...xs.reduce((m, x) => m.set(x, (m.get(x) ?? 0) + 1), new Map<string, number>())].sort((a, b) => b[1] - a[1]);

export interface RepoScan extends MissionScan {
  repo: string; repoUrl: string; company: string; website: string; description: string; headSha: string; branch: string;
  workflowFiles: { file: string; name: string; signals: string[]; triggers: string[] }[]; tfDirs: [string, number][]; modules: [string, number][];
  authors90d: number; changes: { title: string; url: string; date: string; file: string; families: string[] }[];
}

export interface ScanStep { id: string; label: string; detail: string }
export async function scanRepo(input: string, f: F = fetch, token = "", now = new Date(), onStep: (s: ScanStep) => void = () => {}): Promise<RepoScan> {
  const repo = parseRepo(input);
  const headers: Record<string, string> = { accept: "application/vnd.github+json", "user-agent": "revenue-engineering-candidate-demo" };
  if (token) headers.authorization = `Bearer ${token}`;
  const api = async <T>(path: string, optional = false): Promise<T> => {
    let res = await f(`${API}${path}`, { headers });
    if (res.status === 401 && headers.authorization) { delete headers.authorization; res = await f(`${API}${path}`, { headers }); } // a bad token must not block public reads
    if (res.status === 404) { if (optional) return null as T; throw new ScanError(`GitHub has no public repository ${repo}.`, 404); }
    if (res.status === 403 || res.status === 429) {
      const msg = await res.json().then((j: { message?: string }) => j.message ?? "", () => "");
      if (res.status === 429 || /rate limit/i.test(msg)) throw new ScanError("GitHub's rate limit for unauthenticated reads is used up (about six repositories an hour). Try again later, or set GITHUB_TOKEN on the server.", 429);
      if (optional) return null as T;
      throw new ScanError(`GitHub refused to serve ${repo}: ${msg.slice(0, 160) || "access denied"}`, 403);
    }
    if (res.status === 409) { if (optional) return null as T; throw new ScanError(`${repo} is empty.`, 422); }
    if (!res.ok) throw new ScanError(`GitHub answered ${res.status} for ${path}.`, 502);
    return (await res.json()) as T;
  };
  const raw = async (sha: string, path: string) => { const res = await f(`${RAW}/${repo}/${sha}/${path.split("/").map(encodeURIComponent).join("/")}`); return res.ok ? (await res.text()).slice(0, 200_000) : ""; };
  const many = async <A, B>(xs: A[], fn: (x: A) => Promise<B>) => { const out: B[] = []; for (let i = 0; i < xs.length; i += 20) out.push(...(await Promise.all(xs.slice(i, i + 20).map(fn)))); return out; };

  const meta = await api<{ full_name: string; default_branch: string; description: string | null; homepage: string | null; private: boolean; owner: { login: string } }>(`/repos/${repo}`);
  if (meta.private) throw new ScanError("Only public repositories are read.", 403);
  const head = await api<{ sha: string }[]>(`/repos/${meta.full_name}/commits?per_page=1`);
  if (!head?.[0]) throw new ScanError(`${repo} has no commits.`, 422);
  const sha = head[0].sha;
  onStep({ id: "repo", label: "Repository found", detail: `${meta.full_name} · ${meta.default_branch} @ ${sha.slice(0, 7)}` });
  const tree = await api<{ tree: { path: string; type: string }[]; truncated: boolean }>(`/repos/${meta.full_name}/git/trees/${sha}?recursive=1`);
  const owner = await api<{ name: string | null; blog: string | null }>(`/users/${meta.owner.login}`, true);
  const paths = tree.tree.filter((t) => t.type === "blob").map((t) => t.path);
  const tfAll = paths.filter((p) => p.endsWith(".tf") && !/(^|\/)(node_modules|vendor|\.terraform)\//.test(p));
  const wfAll = paths.filter((p) => /^\.github\/workflows\/[^/]+\.ya?ml$/.test(p));
  const dirOf = (p: string) => p.split("/").slice(0, 2).join("/") || ".";
  const tfDirs = tally(tfAll.map((p) => (p.includes("/") ? dirOf(p) : ".")));
  const tfRead = tfAll.slice(0, TF_CAP), wfRead = wfAll.slice(0, WF_CAP);
  onStep({ id: "tree", label: "File list read", detail: `${paths.length.toLocaleString("en-US")} files · ${tfAll.length} Terraform · ${wfAll.length} workflows` });
  const tf = await many(tfRead, async (p) => parseTerraform(p, await raw(sha, p)));
  onStep({ id: "tf", label: "Terraform parsed", detail: `${tf.reduce((a, t) => a + t.resources.length, 0)} resources declared in ${tfRead.length} files` });
  const workflowFiles = await many(wfRead, async (p) => parseWorkflow(p, await raw(sha, p)));
  onStep({ id: "wf", label: "Workflows parsed", detail: `${workflowFiles.filter((w) => w.signals.includes("terraform apply")).length} apply Terraform · ${workflowFiles.filter((w) => w.signals.includes("docker/build-push-action")).length} build images` });
  const resources = tf.flatMap((t) => t.resources);
  const aws = resources.filter((r) => r.type.startsWith("aws_"));

  const since = new Date(now.getTime() - 90 * 86400000).toISOString();
  const commits = (await api<{ commit: { author: { name: string } | null } }[]>(`/repos/${meta.full_name}/commits?since=${since}&per_page=100`, true)) ?? [];
  const top = tfDirs[0]?.[0];
  const tfCommits = top ? (await api<{ sha: string; commit: { message: string; author: { date: string } | null } }[]>(`/repos/${meta.full_name}/commits?since=${since}&per_page=30${top === "." ? "" : `&path=${encodeURIComponent(top)}`}`, true)) ?? [] : [];
  const changes = (await many(tfCommits.slice(0, 3), async (c) => {
    const d = await api<{ files?: { filename: string; patch?: string }[] }>(`/repos/${meta.full_name}/commits/${c.sha}`, true);
    const files = (d?.files ?? []).filter((x) => x.filename.endsWith(".tf"));
    if (!files.length) return null;
    const patch = files.map((x) => `diff --git a/${x.filename} b/${x.filename}\n${x.patch ?? ""}`).join("\n");
    const pr = c.commit.message.match(/\(#(\d+)\)/)?.[1];
    return { title: c.commit.message.split("\n")[0].slice(0, 140), url: pr ? `https://github.com/${meta.full_name}/pull/${pr}` : `https://github.com/${meta.full_name}/commit/${c.sha}`, date: c.commit.author?.date ?? "", file: files[0].filename, families: [...new Set(analysePatch(patch).map((x) => x.failureType))] };
  })).filter((x): x is NonNullable<typeof x> => Boolean(x));

  onStep({ id: "commits", label: "90 days of history read", detail: `${commits.length === 100 ? "100+" : commits.length} commits · ${tfCommits.length} touch infrastructure · ${changes.length} diffs read` });
  const limits: string[] = [];
  if (tree.truncated) limits.push("GitHub truncated the file listing for this repository, so counts are lower bounds.");
  if (tfAll.length > TF_CAP) limits.push(`Read ${TF_CAP} of ${tfAll.length} Terraform files; resource counts are lower bounds.`);
  if (wfAll.length > WF_CAP) limits.push(`Read ${WF_CAP} of ${wfAll.length} workflow files.`);
  if (commits.length === 100) limits.push("Commit count is capped at the first 100 in 90 days.");
  if (top && tfDirs.length > 1) limits.push(`Infrastructure commits are counted under ${top === "." ? "the repository root" : top} only.`);
  return {
    repo: meta.full_name, repoUrl: `https://github.com/${meta.full_name}`, company: owner?.name?.trim() || meta.owner.login, website: (meta.homepage || owner?.blog || "").trim(), description: meta.description ?? "", headSha: sha, branch: meta.default_branch,
    source: "live", scannedAt: now.toISOString(), tfFiles: tfAll.length, tfRead: tfRead.length, workflows: wfAll.length,
    applies: workflowFiles.filter((w) => w.signals.includes("terraform apply")).map((w) => ({ file: w.file, name: w.name })),
    tfCommits90d: top ? tfCommits.length : 0, commits90d: commits.length === 100 ? "100+" : String(commits.length), authors90d: new Set(commits.map((c) => c.commit.author?.name ?? "")).size,
    resourceCounts: tally(aws.map((r) => r.type)), families: tally(aws.map((r) => r.type.split("_")[1])), otherClouds: tally(resources.filter((r) => /^(google|azurerm)_/.test(r.type)).map((r) => r.type.split("_")[0])),
    resources: aws.slice(0, RES_CAP), limits, workflowFiles, tfDirs, modules: tally(tf.flatMap((t) => t.modules)).slice(0, 8), changes,
  };
}

const n = (s: MissionScan, t: string) => s.resourceCounts.find(([k]) => k === t)?.[1] ?? 0;
const fam = (s: MissionScan, t: string) => s.families.find(([k]) => k === t)?.[1] ?? 0;
/** What the documented product could do for this repository today. A rule, shown with its inputs. */
export function fit(s: MissionScan): { label: string; tone: "go" | "plain" | "risk"; segment: string; why: string } {
  const ecs = fam(s, "ecs"), eks = fam(s, "eks"), awsTotal = s.families.reduce((a, [, c]) => a + c, 0);
  if (ecs > 0 && s.applies.length > 0) return { label: "Documented path", tone: "go", segment: "ecs-terraform", why: `${ecs} ECS resources and ${s.applies.length} workflow${s.applies.length === 1 ? "" : "s"} that apply Terraform: the GitHub and AWS path Proofline documents.` };
  if (ecs > 0) return { label: "ECS, apply not seen", tone: "plain", segment: "ecs-terraform", why: `${ecs} ECS resources, but no GitHub Actions workflow here applies Terraform, so how changes ship is not visible.` };
  if (eks > 0) return { label: "EKS: not read today", tone: "risk", segment: "k8s-gcp", why: `${eks} EKS resources and no ECS. Cluster workloads are not read, so a deploy check would end incomplete.` };
  if (awsTotal > 0) return { label: "AWS, other runtime", tone: "plain", segment: "", why: `${awsTotal} AWS resources, none of them ECS or EKS. Exact-commit code review applies; environment checks have nothing documented to read.` };
  if (s.tfFiles > 0) return { label: "No AWS in Terraform", tone: "plain", segment: "", why: "Terraform is present but declares no AWS resources in the files read." };
  return { label: "Code review only", tone: "plain", segment: "", why: "No Terraform in this repository. Only exact-commit code review would apply, with no cloud connection." };
}

export function missionFromScan(s: RepoScan): Mission {
  const blob = (p: string) => `${s.repoUrl}/blob/${s.headSha}/${p}`, tree = `${s.repoUrl}/tree/${s.headSha}`, sha7 = s.headSha.slice(0, 7), day = s.scannedAt.slice(0, 10);
  const f = fit(s);
  const o = (text: string, url?: string): Ev => ({ text, basis: "observed", url });
  const h = (text: string): Ev => ({ text: `${text} Potential risk from a rule; no failure is known.`, basis: "inferred" });
  const env: Ev[] = [o(`${s.tfFiles} Terraform file${s.tfFiles === 1 ? "" : "s"}${s.tfRead < s.tfFiles ? ` (${s.tfRead} read)` : ""} and ${s.workflows} GitHub Actions workflow${s.workflows === 1 ? "" : "s"}, read automatically at commit ${sha7} on ${day}.`, tree)];
  if (s.tfDirs.length) env.push(o(`Terraform lives under ${s.tfDirs.slice(0, 3).map(([d, c]) => `${d} (${c})`).join(", ")}.`, tree));
  if (s.resourceCounts.length) env.push(o(`AWS resources declared in the files read: ${s.resourceCounts.slice(0, 8).map(([t, c]) => `${c} ${t}`).join(", ")}.`, s.resources[0] ? blob(s.resources[0].file) : tree));
  if (s.otherClouds?.length) env.push(o(`Also declares ${s.otherClouds.map(([c, k]) => `${k} ${c === "google" ? "Google Cloud" : "Azure"} resources`).join(" and ")}.`, tree));
  if (s.modules.length) env.push(o(`External modules used: ${s.modules.slice(0, 4).map(([m]) => m).join(", ")}.`, tree));
  if (s.description) env.push(o(`The repository describes itself as: "${s.description.slice(0, 200)}"`, s.repoUrl));
  for (const l of s.limits) env.push(o(`Limit of this scan: ${l}`));

  const flow: Ev[] = [];
  for (const w of s.workflowFiles.filter((x) => x.signals.includes("terraform apply")).slice(0, 3)) flow.push(o(`${w.file} ("${w.name}") runs terraform apply, triggered by ${w.triggers.join(", ") || "an event the scan did not recognise"}${w.signals.includes("id-token: write") ? ", with an OIDC identity token" : ""}.`, blob(w.file)));
  const images = s.workflowFiles.filter((w) => w.signals.includes("docker/build-push-action")), ecsDeploy = s.workflowFiles.filter((w) => w.signals.includes("amazon-ecs-deploy-task-definition")), k8s = s.workflowFiles.filter((w) => w.signals.includes("kubectl") || w.signals.includes("helm"));
  if (images.length) flow.push(o(`${images.length} workflow${images.length === 1 ? " builds and pushes" : "s build and push"} container images; ${images[0].file} is one.`, blob(images[0].file)));
  if (ecsDeploy.length) flow.push(o(`${ecsDeploy[0].file} deploys to ECS directly.`, blob(ecsDeploy[0].file)));
  if (k8s.length) flow.push(o(`${k8s.length} workflow${k8s.length === 1 ? " uses" : "s use"} kubectl or helm; ${k8s[0].file} is one.`, blob(k8s[0].file)));
  if (!s.applies.length) flow.push(o(s.workflows ? "No workflow in this repository applies Terraform. How infrastructure changes ship is not visible here." : "No GitHub Actions workflows in this repository.", `${tree}/.github/workflows`));
  flow.push(o(`${s.commits90d} commits by ${s.authors90d} author name${s.authors90d === 1 ? "" : "s"} in 90 days${s.tfDirs[0] ? `; ${s.tfCommits90d} touched ${s.tfDirs[0][0] === "." ? "Terraform at the repository root" : s.tfDirs[0][0]}` : ""}.`, `${s.repoUrl}/commits`));

  const risks: Ev[] = [];
  const ecs = fam(s, "ecs"), iam = fam(s, "iam"), secrets = fam(s, "secretsmanager"), sg = n(s, "aws_security_group") + n(s, "aws_security_group_rule"), db = n(s, "aws_db_instance") + n(s, "aws_rds_cluster"), scaling = fam(s, "appautoscaling") + fam(s, "autoscaling");
  if (ecs && iam) risks.push(h(`${iam} IAM resources sit beside ${ecs} ECS resources: a narrowed permission would fail at the next task start, not at merge.`));
  if (ecs && secrets) risks.push(h(`${secrets} Secrets Manager resources alongside ECS task definitions: a new secret reference depends on the execution role changing in step.`));
  if (db && (ecs || scaling)) risks.push(h(`${db} database resource${db === 1 ? "" : "s"} with ${scaling ? "autoscaling" : "ECS services"} declared: scaling out multiplies connections against a fixed database limit.`));
  if (sg && (fam(s, "lb") || ecs)) risks.push(h(`${sg} security group resources in front of services: narrowing a rule can cut a path that only fails at runtime.`));
  if (fam(s, "eks") && scaling) risks.push(h("Node group sizes are declared in Terraform while an autoscaler changes them at runtime: declared and actual state can drift."));

  const useCase: Ev[] = [];
  if (f.segment === "ecs-terraform" && s.applies.length) useCase.push({ text: `Change checks on pull requests that touch ${s.tfDirs[0]?.[0] ?? "the Terraform"}, reviewed at the exact commit.`, basis: "proposed" }, { text: "AWS environment reviews are currently off, so today the environment would show Not checked. An environment-aware evaluation needs the founder to bring this account in as a design partner.", basis: "documented", url: U.guide });
  else if (f.segment === "k8s-gcp") useCase.push({ text: "None to propose for the environment today: cluster workloads are not read, so a deploy check would end incomplete.", basis: "documented", url: U.loop }, { text: "Exact-commit code review on the free month is the only honest starting point.", basis: "proposed" });
  else useCase.push({ text: "Exact-commit code review, starting with the free month. No cloud connection is needed for that.", basis: "documented", url: U.free });

  return {
    id: missionIdFor(s.repo), company: s.company, website: s.website, repo: s.repo, repoUrl: s.repoUrl, headSha: s.headSha, basis: "observed", status: "researching", segment: f.segment,
    thesis: `${f.label}. ${f.why}`, environment: env, workflow: flow, changes: s.changes,
    incidents: [o("None verified. The scan reads the repository only; no incident history was researched.")], risks,
    tools: [o("Not known. Nothing read establishes which review or reliability tools the team uses.")],
    unknowns: ["Is this repository how the company deploys what its customers use?", "What reviews infrastructure changes today, and with which tools?", "Has a deploy failed recently, and what was the cause?", "Who owns the buying decision for engineering tools?"].map((q, i) => ({ id: `u${i + 1}`, question: q, answer: "" })),
    stakeholders: (Object.keys(LENS) as Persona[]).map((persona, i) => ({ id: `s${i + 1}`, persona, cares: LENS[persona].cares, name: "", sourceUrl: "" })),
    questions: (Object.keys(LENS) as Persona[]).flatMap((persona, i) => LENS[persona].questions.map((text, j) => ({ id: `q${i}${j}`, persona, text, asked: false }))),
    useCase, assumptions: ["This repository is representative of how the company ships to production.", "Someone reviews infrastructure pull requests as a distinct responsibility.", "The team does not already use an AI reviewer it is satisfied with."].map((text, i) => ({ id: `a${i + 1}`, text, status: "unvalidated" as const, note: "" })),
    decisionCriteria: ["Not yet known. To be written with the customer in discovery."],
    adoptionRisks: s.authors90d > 50 ? [o(`${s.authors90d} commit author names in 90 days: seats and review cost across that many contributors need working out before a rollout.`)] : [],
    nextAction: f.tone === "go" ? "Check the scan by eye, then raise this account with the founder as a design-partner candidate." : f.tone === "risk" ? "Hold. Record the product limit in the feedback loop and revisit when the documentation changes." : "Check the scan by eye and decide whether exact-commit review alone is worth a conversation.",
    nextDue: "", nextEvidence: f.why, log: [],
    scan: { source: s.source, scannedAt: s.scannedAt, tfFiles: s.tfFiles, tfRead: s.tfRead, workflows: s.workflows, applies: s.applies, tfCommits90d: s.tfCommits90d, commits90d: s.commits90d, resourceCounts: s.resourceCounts, families: s.families, otherClouds: s.otherClouds, resources: s.resources, limits: s.limits },
  };
}
