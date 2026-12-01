import { U } from "./sources";

/**
 * INTEGRATION CLINIC
 * Each case reproduces a documented behaviour as a deterministic local simulation. The command
 * output is reconstructed from Proofline's documentation (linked per case); none of it was
 * captured from a real Proofline organisation. A case is retested by changing its setup and
 * running it again.
 */
export type Category = "Customer configuration" | "Documented product limit" | "Possible product defect";
export interface Toggle { key: string; label: string; fixed: boolean }
export interface RunOutput { command: string; exit: number; stdout: string; stderr: string; request?: string; response?: string; ok: boolean }
export interface ClinicCase {
  id: string; area: string; title: string; symptom: string; category: Category; doc: string;
  toggles: Toggle[]; checklist: string[]; steps: string[]; resolution: string; escalate: string; customerDraft: string;
  run: (setup: Record<string, boolean>) => RunOutput;
}
const problem = (status: number, title: string, detail: string, extra = "") => `HTTP/1.1 ${status}\ncontent-type: application/problem+json\n\n{\n  "title": "${title}",\n  "status": ${status},\n  "detail": "${detail}"${extra}\n}`;

export const CASES: ClinicCase[] = [
  {
    id: "ci-oidc", area: "Terraform and GitHub Actions", title: "proofline ci review says it is not signed in",
    symptom: "The CI job fails immediately with a keychain or sign-in message, although no token is meant to be needed in GitHub Actions.",
    category: "Customer configuration", doc: U.ci,
    toggles: [{ key: "idToken", label: "Job permissions include id-token: write", fixed: true }],
    checklist: ["Workflow installs the CLI", "Job-level permissions block lists id-token: write", "Repository is enabled in the GitHub App installation", "The person who started the run is a Proofline member"],
    steps: ["Add a job-level permissions block with only contents: read", "Run proofline ci review on a pull_request event", "Observe the sign-in message and exit code 1"],
    resolution: "A job-level permissions block replaces the workflow's. Add id-token: write to the job so the runner can issue the identity token the CLI exchanges.",
    escalate: "Only if the exchange is refused with id-token present and all four access conditions met. The refusal message does not say which condition failed, so send engineering the run URL and actor.",
    customerDraft: "The check could not sign in because the job is not allowed to request an identity token. Your job sets its own permissions, which replaces the workflow default. Adding `id-token: write` to that job fixes it; no secret needs to be stored.",
    run: (s) => s.idToken
      ? { command: "proofline ci review --sarif proofline.sarif --annotations", exit: 0, stdout: "Review COMPLETED for 5c8d3ab\n0 open findings at or above threshold\nreview_url: https://proofline.sh/…/reviews/…", stderr: "", ok: true }
      : { command: "proofline ci review --sarif proofline.sarif --annotations", exit: 1, stdout: "", stderr: "proofline: not signed in. The runner issued no OIDC token.\nhint: the job's permissions must include id-token: write", ok: false },
  },
  {
    id: "repo-selection", area: "Repository selection", title: "No review appears and the job exits 4",
    symptom: "The job waits the full timeout, prints nothing on stdout and exits 4. The pull request is not in Proofline at all.",
    category: "Customer configuration", doc: U.missing,
    toggles: [{ key: "repoEnabled", label: "Repository is selected in the GitHub App installation", fixed: true }],
    checklist: ["GitHub App installed on the organisation", "This repository is in the installation's selected repositories", "Pull request was opened after installation"],
    steps: ["Install the GitHub App with 'Only select repositories' and leave this repository out", "Open a pull request", "Run proofline ci review and wait for the deadline"],
    resolution: "Add the repository to the GitHub App installation's repository access. Pull requests closed before installation are not imported; open or update one after.",
    escalate: "If the repository is selected and the pull request still never appears.",
    customerDraft: "Proofline cannot see this repository yet. The GitHub App was installed for selected repositories and this one is not on the list. An organisation owner can add it under the app's repository access, then push a commit to the pull request.",
    run: (s) => s.repoEnabled
      ? { command: "proofline ci review --timeout 30", exit: 0, stdout: "Review COMPLETED for a3f9c12", stderr: "", ok: true }
      : { command: "proofline ci review --timeout 30", exit: 4, stdout: "", stderr: "proofline: no review for commit a3f9c12d… by the deadline", ok: false },
  },
  {
    id: "github-app", area: "GitHub App installation", title: "Pull requests are listed as not reviewed",
    symptom: "Pull requests show up under 'Pull requests not reviewed' with a reason instead of a review.",
    category: "Customer configuration", doc: U.missing,
    toggles: [{ key: "seat", label: "Author has a seat", fixed: true }, { key: "credits", label: "Free month active or credits available", fixed: true }],
    checklist: ["Author has a seat", "Repository reviews are on", "Organisation pull request reviews are on", "Credits or trial coverage available", "Environment links complete", "Trigger label added by someone with write access"],
    steps: ["Open a pull request as an author without a seat", "Open the 'Pull requests not reviewed' list", "Filter by reason"],
    resolution: "The list names one of six documented reasons. For 'No seat', an administrator assigns seats from the row. For 'Credits', check Billing and spend limits. Then rerun the review.",
    escalate: "If a pull request is not reviewed and the list shows no reason for it.",
    customerDraft: "Each unreviewed pull request has a stated reason in your console. Yours shows the author without a seat. An administrator can assign it from that list, and the review can then be rerun.",
    run: (s) => {
      const reason = !s.seat ? "No seat" : !s.credits ? "Credits" : "";
      return reason
        ? { command: "proofline findings --pr 214", exit: 1, stdout: "", stderr: `proofline: no review found for pull request 214\nconsole: listed under "Pull requests not reviewed" with reason: ${reason}`, ok: false }
        : { command: "proofline findings --pr 214", exit: 0, stdout: "Review COMPLETED · 1 finding\n● Connections run out before new tasks are healthy", stderr: "", ok: true };
    },
  },
  {
    id: "cli-path", area: "CLI setup", title: "proofline: command not found after installing",
    symptom: "The installer finishes but the shell cannot find the command.",
    category: "Customer configuration", doc: U.cli,
    toggles: [{ key: "path", label: "~/.local/bin is on PATH in the file this shell reads", fixed: true }],
    checklist: ["Installer completed", "command -v proofline prints a path", "PATH line is in the right shell file (zsh: ~/.zshrc, Bash on macOS: ~/.bash_profile)"],
    steps: ["Run the installer in a shell without ~/.local/bin on PATH", "Run proofline status"],
    resolution: "Add the export line to the file your shell actually reads, then open a new shell. Empty output from command -v means the line went to the wrong file.",
    escalate: "Not a product issue.",
    customerDraft: "The CLI installed correctly; your shell just is not looking in its folder. Add the line below to your shell profile and open a new terminal.\n\nexport PATH=\"$HOME/.local/bin:$PATH\"",
    run: (s) => s.path
      ? { command: "command -v proofline && proofline status", exit: 0, stdout: "/home/dev/.local/bin/proofline\norganization: acme\nscopes: reviews:read findings:read reviews:request\nserver access: ok", stderr: "", ok: true }
      : { command: "curl -fsSL https://proofline.sh/cli | sh && proofline status", exit: 127, stdout: "proofline install: /home/dev/.local/bin is not on PATH; add it to run proofline by name", stderr: "sh: proofline: command not found", ok: false },
  },
  {
    id: "cli-scope", area: "API and SDK failures", title: "Rerun is refused with 403",
    symptom: "Reading reviews works, but proofline rerun fails.",
    category: "Customer configuration", doc: U.auth,
    toggles: [{ key: "scope", label: "Token carries reviews:rerun", fixed: true }],
    checklist: ["proofline status lists the scopes", "The command's scope is among them", "Organisation key policy allows the scope"],
    steps: ["Sign in with the default scopes", "Run proofline rerun REVIEW_ID", "Inspect the problem document"],
    resolution: "Default sign-in grants reviews:read, findings:read and reviews:request. Sign in again adding --scope reviews:rerun. If the organisation's key policy disallows it, an owner must change the policy.",
    escalate: "If the token lists the scope and the 403 detail still names it.",
    customerDraft: "Your sign-in does not include permission to rerun reviews; the default covers reading and requesting only. Signing in again with the rerun scope added fixes it.",
    run: (s) => s.scope
      ? { command: "proofline rerun rev_81c2 --no-wait", exit: 0, stdout: "Rerun requested. A new review record will be created; the earlier one is unchanged.", stderr: "", request: "POST /api/v1/organizations/{org_id}/reviews/rev_81c2/rerun\nauthorization: Bearer ••••", response: "HTTP/1.1 202", ok: true }
      : { command: "proofline rerun rev_81c2 --no-wait", exit: 1, stdout: "", stderr: "proofline: forbidden: the token lacks the scope this operation needs", request: "POST /api/v1/organizations/{org_id}/reviews/rev_81c2/rerun\nauthorization: Bearer ••••", response: problem(403, "forbidden", "token lacks scope reviews:rerun"), ok: false },
  },
  {
    id: "token-expired", area: "CLI authentication", title: "Everything returns 401 two weeks after setup",
    symptom: "A script that worked during week one of the evaluation starts failing on every call.",
    category: "Customer configuration", doc: U.auth,
    toggles: [{ key: "fresh", label: "Token is an organisation token within its lifetime", fixed: true }],
    checklist: ["proofline status shows expiry in the future", "Token kind suits the use: CLI device tokens last 14 days"],
    steps: ["Sign in with proofline login", "Use the stored token from a script for 15 days", "Call any read endpoint"],
    resolution: "CLI device tokens last 14 days. For anything unattended, an administrator creates an organisation token (90 days by default, up to 365) restricted to the repositories it needs.",
    escalate: "Not a product issue. Worth raising as onboarding friction: an evaluation commonly outlasts 14 days.",
    customerDraft: "The sign-in your script was using expires after 14 days by design. For automation, an administrator should create an organisation API token limited to this repository; I can walk through it on a call.",
    run: (s) => s.fresh
      ? { command: "proofline reviews --json", exit: 0, stdout: "{ \"items\": [ … ], \"truncated\": false }", stderr: "", request: "GET /api/v1/organizations/{org_id}/reviews?limit=50", response: "HTTP/1.1 200", ok: true }
      : { command: "proofline reviews --json", exit: 1, stdout: "", stderr: "proofline: unauthorized: sign in again with proofline login", request: "GET /api/v1/organizations/{org_id}/reviews?limit=50", response: problem(401, "unauthorized", "token expired"), ok: false },
  },
  {
    id: "aws-role", area: "AWS read-only role", title: "Deploy checks end incomplete after connecting AWS",
    symptom: "The connection shows as installed, but checks report a gap.",
    category: "Customer configuration", doc: U.loop,
    toggles: [{ key: "inventory", label: "Role was installed with the account inventory grant", fixed: true }, { key: "region", label: "Environment reads the region the service runs in", fixed: true }],
    checklist: ["Role created from the template for this connection (its own external ID)", "Trust and permission policies reviewed before install", "Inventory grant selected", "Every region the environment reads is included", "Check connection run from the Status tab"],
    steps: ["Install the reader role without the inventory grant", "Link the account to the environment", "Open a deploy and read its checks"],
    resolution: "Reinstall the role from the connection's own template with the inventory grant, include each region the environment reads, then run Check connection. Do not add secret, SSM, KMS or S3 object reads: the documented role does not request them.",
    escalate: "If Diagnostics shows the role assumed and inventory current but checks still name a permissions gap.",
    customerDraft: "The role is in place but was created without the inventory permissions, so there is nothing recorded to check against. Re-applying the template with the inventory option selected resolves it. It stays read-only and does not ask for secrets, parameters, object contents or image layers.",
    run: (s) => s.inventory && s.region
      ? { command: "proofline setup status", exit: 0, stdout: "{ \"aws\": { \"connection\": \"ok\", \"inventory\": \"current\" }, \"blockers\": [] }", stderr: "", ok: true }
      : { command: "proofline setup status", exit: 0, stdout: `{ "aws": { "connection": "ok", "inventory": "${s.inventory ? "current" : "refused"}" },\n  "blockers": ["${s.inventory ? "environment does not read region eu-central-1" : "role lacks ECS reads: checks end incomplete"}"] }`, stderr: "", ok: false },
  },
  {
    id: "aws-not-checked", area: "Missing environment evidence", title: "The AWS environment shows Not checked",
    symptom: "Setup is complete and verified, yet every review lists the AWS environment as Not checked.",
    category: "Documented product limit", doc: U.guide,
    toggles: [{ key: "partner", label: "Environment checks enabled for this organisation by the Proofline team", fixed: true }],
    checklist: ["Repository linked to the environment", "AWS connection verified", "Inventory current", "Environment checks served for this environment"],
    steps: ["Complete the GitHub and AWS guide end to end", "Open a pull request that changes the connected deployment", "Read the environment status on the review"],
    resolution: "This is expected today. The guide states that AWS environment reviews are currently off and show Not checked, and the comparison page says environment checks are unavailable to new workspaces. Do not present it as a fault, and do not promise a date. Ask the founder whether this account can join as a design partner.",
    escalate: "To the founder, as a commercial decision, not to engineering as a defect.",
    customerDraft: "Your setup is correct. Environment-aware review on AWS is not switched on for new organisations yet, so the review honestly reports the environment as not checked instead of implying it passed. The code review you are getting is at the exact commit. I am asking whether we can include you in the group where environment checks are enabled, and will come back with a clear yes or no.",
    run: (s) => ({ command: "proofline findings --pr 214", exit: s.partner ? 0 : 2, stdout: `Review ${s.partner ? "COMPLETED" : "INCOMPLETE"}\nenvironment orders-prod: ${s.partner ? "Checked against snapshot 09:12 UTC" : "Not checked (AWS environment reviews are off)"}`, stderr: "", ok: Boolean(s.partner) }),
  },
  {
    id: "eks", area: "Unsupported or partially supported workflows", title: "Deploy checks on an EKS runtime always end incomplete",
    symptom: "A team on Kubernetes connects AWS and every deploy check is incomplete.",
    category: "Documented product limit", doc: U.loop,
    toggles: [{ key: "ecs", label: "Evaluate on an ECS service instead", fixed: true }],
    checklist: ["Runtime adapter chosen", "Runtime is ECS (cluster workloads on EKS are not read yet)", "Build provenance published; private repositories need GitHub Enterprise Cloud for attestations"],
    steps: ["Choose an EKS cluster as the runtime", "Record a deploy", "Read the check result"],
    resolution: "Documented: Proofline does not read an EKS cluster's workloads yet. Qualify this in discovery, before an evaluation is agreed. If the customer also runs an ECS service, scope the evaluation to that path.",
    escalate: "Log it in the feedback loop with the account attached. It is demand evidence for the roadmap, not a bug.",
    customerDraft: "Proofline does not read workloads inside an EKS cluster yet, so deploy checks there cannot complete. I would rather say that now than have you find it in week two. If one of your services runs on ECS we can evaluate on that; otherwise I will note your interest and tell you when this changes.",
    run: (s) => ({ command: "proofline ci deploy", exit: s.ecs ? 0 : 2, stdout: s.ecs ? "deploy checks: No regression (rollout complete, desired task count running)" : "deploy checks: Checks incomplete\nreason: runtime is EKS; cluster workloads are not read", stderr: "", ok: Boolean(s.ecs) }),
  },
  {
    id: "local-incomplete", area: "CLI setup", title: "proofline review exits 2 on a local change",
    symptom: "An engineer tries the CLI on uncommitted work and gets INCOMPLETE, and concludes the product is broken.",
    category: "Documented product limit", doc: U.cli,
    toggles: [{ key: "pr", label: "Review the pull request instead (--pr)", fixed: true }],
    checklist: ["Change is on a pull request", "Using --pr NUMBER for a full code review"],
    steps: ["Run proofline review on local changes", "Read the outcome and exit code"],
    resolution: "Documented behaviour: local, commit, range and file reviews run no code assessment and report INCOMPLETE with exit 2. Only pull request reviews run the code review. Use --pr.",
    escalate: "Raise as positioning and onboarding friction: the first command a new user tries reports INCOMPLETE.",
    customerDraft: "That result is expected: reviewing local changes does not run the full code review, so it reports incomplete. Point the same command at the pull request with --pr and you will get the complete review.",
    run: (s) => s.pr
      ? { command: "proofline review --pr 214", exit: 0, stdout: "Review COMPLETED\n1 finding", stderr: "", ok: true }
      : { command: "proofline review", exit: 2, stdout: "Review INCOMPLETE\nCode-only: incomplete (CODE_ASSESSMENT_UNAVAILABLE)", stderr: "", ok: false },
  },
  {
    id: "defect-template", area: "API and SDK failures", title: "Template: a suspected product defect",
    symptom: "Hypothetical example of how a real defect would be handed to engineering: a completed review whose JSON outcome and exit code disagree.",
    category: "Possible product defect", doc: U.cli,
    toggles: [{ key: "retested", label: "Reproduced twice on a clean checkout with the CLI version recorded", fixed: true }],
    checklist: ["Configuration causes ruled out with the cases above", "Documented limits ruled out", "CLI version, organisation, review ID, command and full output recorded", "Reproduced on a clean checkout"],
    steps: ["Record proofline --version", "Run the failing command with --json and capture stdout, stderr and exit code", "Repeat on a clean clone", "File the case with the review ID"],
    resolution: "None from our side. A defect is handed over as a reproducible case; the customer is told what we know and what we do not.",
    escalate: "Always. Use the generated issue. Do not promise a fix date.",
    customerDraft: "We have reproduced what you saw and passed engineering an exact case: version, command, review ID and output. I do not have a fix date and will not guess one. I will update you when I do, and in the meantime here is the workaround we have confirmed.",
    run: (s) => ({ command: "proofline review --pr 214 --json; echo $?", exit: 0, stdout: s.retested ? "Reproduced 2 of 2 on a clean checkout. Case ready to file." : "{ \"outcome\": \"COMPLETED\", … }\n0\n(simulated placeholder: no real defect is known or implied)", stderr: "", ok: Boolean(s.retested) }),
  },
];
export const caseById = (id: string) => CASES.find((c) => c.id === id);

export function issueDraft(c: ClinicCase, out: RunOutput): string {
  return [`### ${c.title}`, "", `**Classification:** ${c.category}`, `**Area:** ${c.area}`, "", "**Steps to reproduce**", ...c.steps.map((s, i) => `${i + 1}. ${s}`), "", "**Command**", "```", out.command, "```", "**Observed**", "```", `exit ${out.exit}`, out.stdout, out.stderr, "```", ...(out.response ? ["**Response**", "```", out.response, "```"] : []), "", `**Expected:** per ${c.doc}`, "", "_Reconstructed in the Integration Clinic simulator from documented behaviour. Replace with captured output before filing._"].join("\n");
}
