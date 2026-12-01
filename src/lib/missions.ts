import type { Ev, Mission, Persona } from "./types";
import { OBSERVED, PROSPECTS } from "./prospects";
import { analysePatch } from "./adapter";
import { U } from "./sources";

const fam = (p: { awsFamilies: [string, number][] }, f: string) => p.awsFamilies.find(([k]) => k === f)?.[1] ?? 0;
const count = (o: { resourceCounts: [string, number][] }, t: string) => o.resourceCounts.find(([k]) => k === t)?.[1] ?? 0;

const LENS: Record<Persona, { cares: string; questions: string[] }> = {
  "Staff engineer": { cares: "Whether findings are correct and specific enough to act on, and how much noise comes with them.", questions: ["Walk me through the last deploy that went wrong. When did you know, and how?", "When you approve an infrastructure change, what do you check it against?", "Which of your recent infrastructure pull requests would you have wanted a second opinion on?"] },
  "Platform engineer": { cares: "Setup effort, what the role can read, and whether it fits the existing pipeline without owning it.", questions: ["How does a change get from merge to production here? Where does Terraform run?", "Who can create an IAM role in the production account, and how long does that take?", "Which environments exist, and does staging tell you anything reliable about production?"] },
  CTO: { cares: "Release confidence, engineering time lost to failed deploys, and whether this replaces or adds to existing tools.", questions: ["What does a failed production deploy cost you, in whatever unit you track?", "What are you using for code review today, and where does it stop?", "If this worked, what would you stop doing?"] },
  "VP Engineering": { cares: "Availability targets, incident load on the team, and predictable cost.", questions: ["Do you have an availability target, and how are you tracking against it?", "How many engineers get pulled into a deploy-related incident?", "Who would own this internally, and who decides?"] },
  "Security reviewer": { cares: "Exactly what is read, where it goes, who can see it, and what is stored.", questions: ["What is your process for approving read access to production accounts for a vendor?", "Are there data types that must not leave your cloud account or reach a model provider?", "Do you need a named certification or a specific hosting region?"] },
};

interface Custom { id: string; segment: string; thesis: string; env: Ev[]; flow: Ev[]; risks: Ev[]; useCase: Ev[]; assumptions: string[]; adoption: Ev[]; unknowns: string[]; next: string; nextEvidence: string }

const CUSTOM: Custom[] = [
  {
    id: "fleetdm-fleet", segment: "ecs-terraform",
    thesis: "Fleet runs ECS services on AWS, defines them in Terraform in its main repository, and applies that Terraform from a GitHub Actions workflow. That is the deployment path Proofline documents most completely.",
    env: [{ text: "Inferred: 'dogfood' is Fleet's own internal instance of its product. Whether Fleet's customer-facing cloud is deployed the same way cannot be seen from this repository.", basis: "inferred" }],
    flow: [{ text: "Inferred: the dogfood deploy is started by hand (workflow_dispatch), so an apply is a deliberate act by a person, not a consequence of merge.", basis: "inferred" }],
    risks: [
      { text: "IAM is the largest declared family. A narrowed permission would fail at the next task start, not at merge. Potential risk; no failure is known.", basis: "inferred" },
      { text: "18 Secrets Manager resources alongside ECS task definitions: a new secret reference depends on the execution role being updated in step. Potential risk; no failure is known.", basis: "inferred" },
    ],
    useCase: [
      { text: "Change checks on pull requests that touch infrastructure/dogfood, reviewed at the exact commit.", basis: "proposed" },
      { text: "AWS environment reviews are currently off, so today the environment would show Not checked. An environment-aware evaluation needs the founder to bring Fleet in as a design partner.", basis: "documented", url: U.guide },
    ],
    assumptions: ["The dogfood environment is representative of how Fleet deploys what its customers use.", "Someone at Fleet reviews infrastructure pull requests as a distinct responsibility.", "A read-only role in the dogfood account would be approved faster than one in a customer-facing account.", "Fleet does not already use an AI reviewer it is satisfied with."],
    adoption: [{ text: "Fleet's repository had 170 commit authors in 90 days. Seats and review cost across that many contributors need working out before a rollout.", basis: "observed" }, { text: "Fleet is open source: a public review could be shared, but findings about its infrastructure would also be public.", basis: "inferred" }],
    unknowns: ["Which environment matters commercially: dogfood, a managed cloud, or customers' own?", "What reviews infrastructure changes today, and what code review tooling is in use?", "Has a deploy failed recently, and what was the cause?", "Who owns the buying decision for engineering tools?", "Are images built with attestations for the services deployed to ECS?"],
    next: "Ask the founder whether Fleet could be a design-partner candidate, then find the owner of infrastructure/dogfood from public commit history.",
    nextEvidence: "The dogfood deploy workflow and ECS Terraform match the documented GitHub and AWS path.",
  },
  {
    id: "onyx-dot-app-onyx", segment: "agent-heavy",
    thesis: "Onyx ships fast from one repository and keeps its AWS deployment Terraform beside the application. It is a small AI product company, the profile most of Proofline's named customers share. Its AWS runtime is EKS, which limits what an environment evaluation could show today.",
    env: [{ text: "Inferred: deployment/terraform is what Onyx offers for running the product on AWS. Whether Onyx's own hosted service uses these modules is not visible.", basis: "inferred" }],
    flow: [{ text: "Inferred: releases are cut by tag. No workflow in this repository applies Terraform, so infrastructure changes are applied elsewhere or by hand.", basis: "inferred" }],
    risks: [
      { text: "Application and its OpenSearch, Postgres and Redis definitions change in the same repository at high frequency: 37 Terraform commits in 90 days. A change to one can assume a state of the other. Potential risk; no failure is known.", basis: "inferred" },
    ],
    useCase: [
      { text: "Exact-commit review on a busy repository, starting with the free month. No cloud connection is needed for that.", basis: "documented", url: U.free },
      { text: "Environment checks are not a fit yet: the runtime is EKS, and cluster workloads are not read.", basis: "documented", url: U.loop },
    ],
    assumptions: ["The team feels review as a bottleneck at its merge rate.", "Much of the code is written with coding agents.", "The person who would install a GitHub App is also the buyer."],
    adoption: [{ text: "If value is code review only, Proofline competes directly with reviewers the team may already have.", basis: "inferred" }],
    unknowns: ["How is Onyx's own hosted service deployed?", "What reviews pull requests today?", "Who decides on developer tooling?", "Is a production-aware review something they have wished for, or only a nice idea?"],
    next: "Prepare a short walkthrough on one of their merged Terraform pull requests, and hold it until an outreach experiment is approved.",
    nextEvidence: "37 commits to Terraform by 7 people in 90 days, in the same repository as the application.",
  },
  {
    id: "mattermost-mattermost-cloud-monitoring", segment: "k8s-gcp",
    thesis: "Mattermost publishes the Terraform for its cloud: EKS clusters, Aurora, load balancers, more than a thousand AWS resources. The problem Proofline addresses plainly exists here. The documented product does not read EKS workloads yet, so this is a mission to qualify honestly and hold.",
    env: [{ text: "Inferred: Mattermost is well above the 20 to 150 engineer range Proofline describes as its fit.", basis: "inferred" }],
    flow: [{ text: "No GitHub Actions workflow in this repository builds or applies anything. How Terraform is applied is not observable here.", basis: "observed" }],
    risks: [{ text: "Node group and autoscaler settings are managed in Terraform while the autoscaler also changes them at runtime, as pull request #919 addresses. That class of drift is what recorded environment evidence is for. Potential risk; the pull request is the only evidence.", basis: "inferred" }],
    useCase: [
      { text: "None to propose today. Deploy checks on an EKS runtime end incomplete because cluster workloads are not read.", basis: "documented", url: U.loop },
      { text: "Record as demand evidence for EKS support, with the repository as the example.", basis: "proposed" },
    ],
    assumptions: ["Terraform here is applied outside GitHub Actions.", "A platform team of this maturity already has policy checks in its pipeline."],
    adoption: [{ text: "Starting an evaluation that can only end incomplete would cost credibility with exactly the audience the product needs.", basis: "proposed" }],
    unknowns: ["How is this Terraform applied, and by whom?", "Is any production workload on ECS?", "Would exact-commit review alone be worth their time?"],
    next: "Hold. Log EKS as a disqualifier in the feedback loop and revisit when the documentation changes.",
    nextEvidence: "Three EKS clusters and four node groups declared; the EKS limit is documented.",
  },
];

/** The dataset keeps the largest families only; fold in the service resources recorded per account so none is lost. */
function mergeFamilies(fams: [string, number][], counts: [string, number][]): [string, number][] {
  const m = new Map(fams);
  const byFam = new Map<string, number>();
  for (const [t, c] of counts) { const f = t.split("_")[1]; byFam.set(f, (byFam.get(f) ?? 0) + c); }
  for (const [f, c] of byFam) m.set(f, Math.max(m.get(f) ?? 0, c));
  return [...m].sort((a, b) => b[1] - a[1]);
}
export function buildMissions(): Mission[] {
  return CUSTOM.map((c) => {
    const p = PROSPECTS.find((x) => x.id === c.id)!;
    const o = OBSERVED[c.id];
    const blob = (f: string) => `${p.repoUrl}/blob/${p.headSha}/${f}`;
    const tree = `${p.repoUrl}/tree/${p.headSha}`;
    const env: Ev[] = [
      { text: `${p.tfFiles} Terraform files declaring ${p.providers.aws ?? 0} AWS resources, read at commit ${p.headSha.slice(0, 7)} on ${p.observedAt}.`, basis: "observed", url: tree },
      { text: `Terraform lives under ${p.tfDirs.slice(0, 3).map(([d, n]) => `${d} (${n} files)`).join(", ")}.`, basis: "observed", url: tree },
    ];
    const rc: [string, string][] = [["aws_ecs_service", "ECS service"], ["aws_ecs_cluster", "ECS cluster"], ["aws_eks_cluster", "EKS cluster"], ["aws_eks_node_group", "EKS node group"], ["aws_rds_cluster", "Aurora cluster"], ["aws_db_instance", "RDS instance"], ["aws_lb", "load balancer"], ["aws_elasticache_replication_group", "ElastiCache group"], ["aws_opensearch_domain", "OpenSearch domain"]];
    const declared = rc.filter(([t]) => count(o, t) > 0).map(([t, l]) => `${count(o, t)} ${l}${count(o, t) === 1 ? "" : "s"}`);
    if (declared.length) env.push({ text: `Declared directly: ${declared.join(", ")}.`, basis: "observed", url: o.resources[0] ? blob(o.resources[0].file) : tree });
    env.push({ text: `By family: ${fam(p, "iam")} IAM, ${fam(p, "security")} security group, ${fam(p, "secretsmanager")} Secrets Manager, ${fam(p, "kms")} KMS, ${fam(p, "lb")} load balancer resources.`, basis: "observed", url: tree });
    const eksModule = o.modules.find(([m]) => m.includes("eks"));
    if (eksModule) env.push({ text: `Uses the module ${eksModule[0]} for its cluster.`, basis: "observed", url: tree });
    env.push(...c.env);

    const flow: Ev[] = [];
    const applies = o.workflows.filter((w) => w.signals.includes("terraform apply"));
    for (const w of applies.slice(0, 2)) flow.push({ text: `${w.file} ("${w.name}") runs terraform plan and terraform apply, triggered by ${w.triggers.join(", ") || "an unlisted event"}${w.signals.includes("aws-actions/configure-aws-credentials") ? ", with AWS credentials from GitHub's OIDC token" : ""}.`, basis: "observed", url: blob(w.file) });
    const attest = o.workflows.filter((w) => w.signals.includes("actions/attest-build-provenance")).length;
    const images = o.workflows.filter((w) => w.signals.includes("docker/build-push-action"));
    if (images.length) flow.push({ text: `${images.length} workflows build and push container images; ${images[0].file} ("${images[0].name}") is one.`, basis: "observed", url: blob(images[0].file) });
    if (attest) flow.push({ text: `${attest} workflows publish build provenance attestations. Whether the deployed service images are among them is not established.`, basis: "observed", url: `${tree}/.github/workflows` });
    flow.push({ text: `${p.commits90d.toLocaleString("en-US")} commits by ${p.authors90d} authors in 90 days; ${p.tfCommits90d} of them touched Terraform, by ${p.tfAuthors90d} people.`, basis: "observed", url: `${p.repoUrl}/commits` });
    flow.push(...c.flow);

    const changes = p.recentTfChanges.slice(0, 6).map((ch) => ({
      title: ch.subject, url: ch.pr ? `${p.repoUrl}/pull/${ch.pr}` : `${p.repoUrl}/commit/${ch.sha}`, date: ch.date, file: ch.tfFiles[0],
      families: [...new Set(analysePatch(ch.patch).map((f) => f.failureType))],
    }));
    return {
      id: p.id, company: p.company, website: p.website, repo: p.repo, repoUrl: p.repoUrl, headSha: p.headSha, basis: "observed",
      status: c.id.startsWith("matter") ? "parked" : "researching", segment: c.segment, thesis: c.thesis,
      environment: env, workflow: flow, changes,
      incidents: [{ text: "None verified. No incident history was researched beyond this repository, so none is listed.", basis: "observed" }],
      risks: c.risks,
      tools: [{ text: "Not known. Nothing in the repository establishes which review or reliability tools the team uses.", basis: "observed" }],
      unknowns: c.unknowns.map((q, i) => ({ id: `u${i + 1}`, question: q, answer: "" })),
      stakeholders: (Object.keys(LENS) as Persona[]).map((persona, i) => ({ id: `s${i + 1}`, persona, cares: LENS[persona].cares, name: "", sourceUrl: "" })),
      questions: (Object.keys(LENS) as Persona[]).flatMap((persona, i) => LENS[persona].questions.map((text, j) => ({ id: `q${i}${j}`, persona, text, asked: false }))),
      useCase: c.useCase,
      assumptions: c.assumptions.map((text, i) => ({ id: `a${i + 1}`, text, status: "unvalidated" as const, note: "" })),
      decisionCriteria: ["Not yet known. To be written with the customer in discovery and recorded in a decision room."],
      adoptionRisks: c.adoption,
      nextAction: c.next, nextDue: "", nextEvidence: c.nextEvidence,
      log: [],
      scan: { source: "dataset" as const, scannedAt: `${p.observedAt}T00:00:00.000Z`, tfFiles: p.tfFiles, tfRead: p.tfFiles, workflows: o.workflows.length, applies: applies.map((w) => ({ file: w.file, name: w.name })), tfCommits90d: p.tfCommits90d, commits90d: String(p.commits90d), resourceCounts: o.resourceCounts, families: mergeFamilies(p.awsFamilies, o.resourceCounts), resources: o.resources, limits: ["Resource tiles list the service resources recorded for this account; family totals come from the full scan."] },
    };
  });
}
export { LENS };
