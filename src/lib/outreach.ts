import type { OutreachKind, Prospect } from "./types";
import { changeUrl, painHypotheses, KIND_LABEL } from "./scoring";
import { analysePatch } from "./adapter";

export interface Composed {
  subject: string;
  body: string;
  evidence: { label: string; url: string }[];
}

function strip(subject: string): string {
  return subject.replace(/\s*\(#\d+\)\s*$/, "").replace(/^(fix|feat|chore|ci|docs|refactor)(\([^)]*\))?:\s*/i, "").trim();
}

function pickChange(p: Prospect) {
  const real = p.recentTfChanges.filter((c) => !/^(chore\(deps\)|build\(deps\)|Update Terraform|fix\(deps\))/i.test(c.subject));
  return real[0] ?? p.recentTfChanges[0] ?? null;
}

/**
 * Deterministic composer. Every sentence about the account is built from a field in the
 * verified dataset, and the links it cites are returned so a reviewer can check them.
 */
export function compose(p: Prospect, kind: OutreachKind, role: string, sender = "[your name]"): Composed {
  const change = pickChange(p);
  const hyp = painHypotheses(p)[0];
  const aws = p.providers.aws ?? 0;
  const evidence: Composed["evidence"] = [{ label: `${p.repo} at ${p.headSha.slice(0, 7)}`, url: `${p.repoUrl}/tree/${p.headSha}` }];
  if (change) evidence.push({ label: change.pr ? `Pull request #${change.pr}` : `Commit ${change.sha.slice(0, 7)}`, url: changeUrl(p, change) });

  const ref = change ? (change.pr ? `#${change.pr}` : change.sha.slice(0, 7)) : "";
  const saw = change
    ? `I was reading ${p.repo} and stopped at ${ref}, "${strip(change.subject)}".`
    : `I was reading the Terraform in ${p.repo}.`;
  const footprint =
    aws > 0
      ? `That repository declares ${aws} AWS resources in Terraform, and ${p.tfCommits90d} commits have touched them since the end of August.`
      : `Terraform in that repository changed in ${p.tfCommits90d} commits since the end of August.`;
  // Prefer what the cited change itself touches; fall back to the repository's largest resource family.
  const own = change ? analysePatch(change.patch)[0] : undefined;
  const why = own
    ? own.hypothesis
    : hyp
      ? `Across the repository, the largest group of declared resources is ${hyp.area}. ${hyp.text}`
      : "Changes like that are reviewed from the diff, without sight of what is running where they will land.";
  const what =
    "Proofline reviews a pull request at its exact commit and, where an AWS environment is connected read-only, against what is recorded as running there. Each finding names the failure mechanism and cites the lines and the infrastructure facts behind it. It never merges anything or changes infrastructure.";
  const ownInfra = p.repoKind === "own-infra";
  const honesty = ownInfra
    ? ""
    : `\n\nOne thing I could not tell from outside: this repository is ${KIND_LABEL[p.repoKind].toLowerCase()}, so I do not know how closely it matches the path your own production changes take. If it does not, tell me and I will stop here.`;
  const ask = "Would a 20-minute call be useful? I would bring two of your merged infrastructure pull requests and show what a review against the environment would have had to check.";

  switch (kind) {
    case "founder_email":
      return {
        subject: `${ref ? ref + " in " : ""}${p.repo.split("/")[1]}`,
        body: `Hi,\n\nI am the founder of Proofline. ${saw}\n\n${footprint} ${why}\n\n${what}${honesty}\n\nNew organisations get one calendar month of hosted review with no card and no cloud connection needed, so trying it costs an install. ${ask}\n\nMohsen`,
        evidence,
      };
    case "cto_email":
      return {
        subject: `Reviewing infrastructure changes at ${p.company}`,
        body: `Hi,\n\n${saw} ${footprint}\n\nThe question I would put to you as ${role || "CTO"}: when a change like that is approved, what does the reviewer know about the environment it deploys into? ${why}\n\n${what}${honesty}\n\nPricing is flat per organisation with unlimited people, so cost does not grow with the team. ${ask}\n\n${sender}\nProofline`,
        evidence,
      };
    case "platform_email":
      return {
        subject: `${ref || "Terraform review"}: what the diff does not show`,
        body: `Hi,\n\n${saw} ${footprint}\n\n${why}\n\n${what}\n\nWhat it needs from you: the GitHub App on the repository, and for environment-aware findings a read-only role in the AWS accounts and regions you choose. What it does not do: replace tests or staging, or tell you a change is safe. No findings means no findings, not a pass.${honesty}\n\n${ask}\n\n${sender}\nProofline`,
        evidence,
      };
    case "linkedin":
      return {
        subject: "",
        body: `${saw} Proofline reviews pull requests like that against the AWS environment they deploy into and cites the evidence for each finding. Open to a short call where I walk through two of your own merged changes?`,
        evidence,
      };
    case "discovery_agenda":
      return {
        subject: `Agenda: ${p.company} and Proofline, 30 minutes`,
        body: `1. Your release path (10 min)\n   How a change gets from pull request to production. Who reviews Terraform, and what they check it against.\n   What I already know from ${p.repo}: ${p.repoSummary}\n\n2. Recent failures (8 min)\n   The last deploy that went wrong and how long it took to explain.${hyp ? `\n   Area I expect to hear about: ${hyp.failureType.toLowerCase()} (${hyp.basis}).` : ""}\n\n3. Current tools (4 min)\n   What reviews code and infrastructure today, and where it stops.\n\n4. What Proofline does and does not do (5 min)\n   Change checks against a connected AWS environment. Read-only. Advisory unless an administrator sets a gate.\n\n5. Next step (3 min)\n   If there is a fit: one representative repository, one deployment path, written success criteria, and who decides.`,
        evidence,
      };
    case "evaluation_invite":
      return {
        subject: `Proposed evaluation on ${p.repo.split("/")[1]}`,
        body: `Hi,\n\nFollowing our call, here is the evaluation I would suggest.\n\nRepository: ${p.repo}\nDeployment path: the Terraform under ${p.tfDirs[0]?.[0] ?? "the repository root"}, applied to one AWS environment you choose.\nLength: two weeks, inside the free month.\n\nSuccess criteria, to edit together:\n- A first review recorded on a real pull request within two days of installing the GitHub App\n- The chosen environment connected read-only, with environment checks served for it\n- Your reviewers rate the findings on ten merged pull requests as correct, useful or noise\n- Access requirements and data flow signed off by whoever owns security review\n\nWhat I need from you: an administrator for the GitHub App install, and someone who can create the read-only AWS role.\n\n${sender}\nProofline`,
        evidence,
      };
    case "follow_up":
      return {
        subject: `Re: ${ref ? ref + " in " : ""}${p.repo.split("/")[1]}`,
        body: `Hi,\n\nOne more data point since my last note${change ? `: ${p.tfCommits90d} commits have changed Terraform in ${p.repo} since the end of August, by ${p.tfAuthors90d} different people` : ""}. That is a lot of review resting on what each reviewer happens to remember about production.\n\nIf this is not yours to look at, who owns infrastructure review at ${p.company}? I will not chase beyond this message.\n\n${sender}\nProofline`,
        evidence,
      };
  }
}
