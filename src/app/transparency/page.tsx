"use client";
import Link from "next/link";
import { Chip, Ext, PageHeader, Panel, Tag } from "@/components/ui";
import { JD_MAP } from "@/lib/jdmap";
import { PROSPECTS } from "@/lib/prospects";

const REAL = [
  ["Prospect dataset", `${PROSPECTS.length} organisations. Each repository was cloned on 29 November 2026 and read at a recorded commit: Terraform files, declared resources, workflow files, commits and authors since 31 August, and the diffs of recent Terraform changes.`],
  ["Product facts", "Capabilities, limits, prices and the stated ideal customer come from proofline.sh pages read on the same day, and from the public OpenAPI document in the Proofline CLI repository."],
  ["Design tokens", "Colours, fonts, weights, radii and spacing were measured from proofline.sh in a browser and applied to an original layout. No Proofline logo or artwork is used."],
  ["Persistence", "Every change is written through one reducer to a JSON file on the server and survives a reload. A Supabase backend is included for hosted deployment."],
];
const SIM = [
  ["Deals past the qualified stage", "Ten records named Sample account 01 to 10. Real companies are never shown as being in talks, in evaluation or as customers."],
  ["Customers and revenue", "Four simulated customers on real list prices. MRR, activation, health and renewal figures follow from them."],
  ["Evaluation analysis", "A local adapter pattern-matches diff lines and raises questions. It is not Proofline and says so wherever its output appears."],
  ["Stage probabilities", "My working assumptions. Proofline has published no conversion history."],
  ["Outreach text", "Composed from dataset fields by a deterministic template. An LLM rewrite is wired but off without a key."],
];
const BLOCKED = [
  ["Live GitHub API from the build sandbox", "The sandbox this was built in cannot reach api.github.com. The live path is covered by unit tests with a mocked API and should be checked once with demo mode off after deployment."],
  ["Proofline API", "No token. The read-only client is written against the public OpenAPI paths and tested with a mock only."],
  ["Supabase", "No project credentials. The backend is tested with a mocked fetch only."],
  ["Hiring, incidents, headcount, decision-makers", "Not collected. They need sources that were not verified in the time available, so the fields are empty."],
  ["Existing GTM engine code", "None was present in the workspace, so nothing was reused."],
  ["Sending", "Deliberately absent. There is no send endpoint anywhere in the code."],
];

function List({ items }: { items: string[][] }) {
  return <ul className="divide-y divide-line">{items.map(([k, v]) => <li key={k} className="grid gap-x-6 gap-y-0.5 px-4 py-2.5 md:grid-cols-[230px_1fr]"><span className="font-medium">{k}</span><span className="text-ink/90">{v}</span></li>)}</ul>;
}

export default function Transparency() {
  return (
    <>
      <PageHeader title="What is real" lede="An unofficial demonstration built by a candidate for the Founding GTM Lead role. It is not a Proofline product and Proofline has not reviewed it. This page says exactly what stands behind each part." />
      <div className="space-y-6">
        <Panel title="Real" aside={<Tag kind="observed" />}><List items={REAL} /></Panel>
        <Panel title="Simulated" aside={<Tag kind="simulated" />}><List items={SIM} /></Panel>
        <Panel title="Blocked or not done"><List items={BLOCKED} /></Panel>
        <Panel title="Job description to feature" aside={<Ext href="https://proofline.sh/careers/founding-gtm-lead/">Read the role</Ext>}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-[13px]">
              <thead className="text-left text-[11.5px] text-muted"><tr className="border-b border-line"><th className="px-4 py-2 font-normal">The role asks for</th><th className="px-2 py-2 font-normal">In this application</th><th className="px-4 py-2 font-normal">State</th></tr></thead>
              <tbody className="divide-y divide-line align-top">
                {JD_MAP.map((r) => <tr key={r.jd}><td className="max-w-[340px] px-4 py-2.5">{r.jd}</td><td className="px-2 py-2.5"><Link href={r.href} className="text-accent-2 underline decoration-accent-2/30 underline-offset-2 hover:decoration-accent-2">{r.feature}</Link></td><td className="px-4 py-2.5"><Chip tone={r.state === "built" ? "good" : "plain"}>{r.state === "built" ? "Built" : "Partly"}</Chip></td></tr>)}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </>
  );
}
