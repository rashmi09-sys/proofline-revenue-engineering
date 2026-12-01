import type { Cluster, Deal, Feedback, Mission, Room } from "./types";
import { PRICES } from "./sources";
import { roi, roomSummary } from "./rules";

const money = (n: number) => `${Math.round(n).toLocaleString("en-US")} USD`;

export function evaluationReport(room: Room, mission: Mission): string {
  const s = roomSummary(room.criteria);
  const list = (states: string[]) => room.criteria.filter((c) => states.includes(c.state));
  const line = (c: Room["criteria"][number]) => `- [${c.group}] ${c.text}${c.note ? `\n  Note: ${c.note}` : ""}`;
  const out = [`# Evaluation report: ${mission.company}`, "", `Repository: ${room.repo}`, `Deployment path: ${room.path}`, `Scope: ${room.scope}`, `Decision owner: ${room.decisionOwner || "not named"}`, "", `## Where it stands: ${s.verdict}`, "", `${s.passed} passed, ${s.failed} not met, ${s.blocked} blocked, ${s.unverified} unverified, of ${room.criteria.length} agreed criteria.`, "", "## The problem we set out to test", "", room.problem, "", "## What was demonstrated", ""];
  out.push(...(list(["passed"]).length ? list(["passed"]).map(line) : ["Nothing has been demonstrated yet."]));
  out.push("", "## What was not met", "", ...(list(["failed"]).length ? list(["failed"]).map(line) : ["None."]));
  out.push("", "## Unresolved questions", "", ...(list(["blocked", "unverified"]).length ? list(["blocked", "unverified"]).map((c) => `${line(c)}\n  Status: ${c.state}`) : ["None."]));
  const open = room.objections.filter((o) => !o.answer.trim());
  out.push("", "## Open objections", "", ...(open.length ? open.map((o) => `- ${o.text}`) : ["None recorded."]));
  out.push("", "## Evidence", "", ...room.evidence.map((e) => `- ${e.at.slice(0, 10)} (${e.basis}) ${e.text}`));
  out.push("", "## What this report does not claim", "", "- A review with no findings does not establish that a deployment will succeed.", "- Walkthroughs from the proof-of-value lab are local simulations on a fixture repository. They are not findings from Proofline about your environment.", "- A criterion marked passed records the customer's own judgment, not ours.");
  return out.join("\n");
}

export function proposal(deal: Deal, mission: Mission, room: Room | undefined): string {
  const p = PRICES[deal.plan];
  const price = deal.billing === "annual" ? p.annual : p.monthly;
  const r = roi(deal.roi);
  const s = room ? roomSummary(room.criteria) : null;
  return [`# Proposal: ${mission.company}`, "", deal.approval === "approved" ? "Founder approval: recorded." : "**DRAFT. Not approved by the founder. Do not send.**", "", "## What you asked us to test", "", room?.problem ?? "No evaluation recorded.", "", "## Outcome of the evaluation", "", s ? `${s.verdict}: ${s.passed} of ${room!.criteria.length} criteria passed, ${s.failed} not met, ${s.blocked} blocked, ${s.unverified} unverified.` : "No evaluation recorded.", "", "## Plan and price", "", `${p.label}: ${price} USD a month${deal.billing === "annual" ? ", billed annually" : ""} (list price). Flat rate, unlimited people and environments.`, `What this plan adds: ${p.adds}.`, `Expected first-year value at list: ${money(price * 12)}.`, "", "Proofline's pricing page says workspace subscriptions are not active yet and that plan allowances are proposed. How payment works must be confirmed with the founder before this is sent.", ...(deal.packagingAsk ? ["", "## Packaging request", "", deal.packagingAsk, `Status: ${deal.approval}. Any change from the published plans is the founder's decision.`] : []), "", "## Business case, on your figures", "", deal.roiSource || "No customer figures recorded yet.", "", `- Deploy-related incidents: ${deal.roi.incidentsPerYear} a year × ${deal.roi.hoursPerIncident} h × ${deal.roi.engineersPerIncident} engineers = ${Math.round(r.incidentHours)} engineer-hours`, `- Delayed deploys: ${deal.roi.delayedDeploysPerMonth} a month × ${deal.roi.hoursPerDelay} h = ${Math.round(r.delayHours)} engineer-hours a year`, `- At ${deal.roi.costPerHour} USD an hour: ${money(r.total)} a year`, `- Share you judge a pre-deploy review could address: ${deal.roi.shareAddressablePct}% = ${money(r.addressable)}`, "", "This is arithmetic on your inputs. It is not a forecast and not a guarantee of savings.", "", "## Adoption plan", "", "1. First repository and first useful review", "2. Environment connected, where environment checks are available to you", "3. Regular use in the delivery workflow", "4. Second repository or team", "5. Value reviewed together at 60 days"].join("\n");
}

export function engineeringIssue(c: Cluster, items: Feedback[]): string {
  return [`### ${c.title}`, "", `**Commercial impact:** ${c.impact}`, `**Scope (my estimate from outside):** ${c.scope}`, `**Evidence:** ${items.length} item${items.length === 1 ? "" : "s"}`, "", ...items.map((f) => `- (${f.basis}; ${f.source}) ${f.text}${f.url.startsWith("http") ? ` ${f.url}` : ""}`), "", "**Reproduce**", "1. Follow the linked source for each item above.", "2. Where an integration clinic case exists, run it and attach the output.", "", "**Proposed next step**", c.nextStep, "", "**Implementation plan (proposal, for engineering to correct)**", "1. Confirm the behaviour is intended and currently as documented.", "2. Decide: change the product, change the message, or change the documentation.", "3. Smallest change first; measure with the feedback count for this cluster over the next 30 days.", ...(c.prUrl ? ["", `**Linked pull request:** ${c.prUrl}`] : [])].join("\n");
}
