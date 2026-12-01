"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useDb } from "@/components/db";
import { Button, Chip, Empty, ErrorBox, Ext, Notice, PageHeader, Panel, fieldCls, labelCls, shortDate } from "@/components/ui";
import { RANKED, prospectById } from "@/lib/prospects";
import { OUTREACH_KINDS, OUTREACH_LABEL, type Draft, type OutreachKind } from "@/lib/types";

const ROLE: Record<OutreachKind, string> = { founder_email: "Founder", cto_email: "CTO", platform_email: "Head of Platform", linkedin: "Platform engineer", discovery_agenda: "Champion", evaluation_invite: "Champion", follow_up: "Head of Platform" };
const STATUS: Record<Draft["status"], string> = { draft: "Draft", pending_approval: "Waiting for approval", approved: "Approved, not sent", rejected: "Rejected" };

function Studio() {
  const { db, mutate, env } = useDb();
  const params = useSearchParams();
  const [accountId, setAccountId] = useState(params.get("account") ?? RANKED[0].p.id);
  const [kind, setKind] = useState<OutreachKind>("platform_email");
  const [role, setRole] = useState(ROLE.platform_email);
  const [useLlm, setUseLlm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [evidence, setEvidence] = useState<{ label: string; url: string }[]>([]);
  const [notice, setNotice] = useState("");
  if (!db) return null;
  const p = prospectById(accountId);

  const generate = async () => {
    setBusy(true); setError(""); setNotice("");
    try {
      const res = await fetch("/api/outreach", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accountId, kind, role, useLlm }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `Server answered ${res.status}`);
      setDraft({ id: `dr_${Date.now().toString(36)}`, accountId, kind, role, subject: data.subject, body: data.body, status: "draft", generator: data.generator, updatedAt: new Date().toISOString() });
      setEvidence(data.evidence); setNotice(data.notice ?? "");
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  const save = async (status: Draft["status"]) => {
    if (!draft) return;
    if (!draft.body.trim()) { setError("The message is empty."); return; }
    const d = { ...draft, status };
    if (await mutate({ type: "draft.save", draft: d }, status === "pending_approval" ? "Sent for approval" : "Draft saved")) setDraft(d);
  };
  const saved = db.drafts;

  return (
    <>
      <PageHeader title="Outreach studio" lede="Every message starts from something specific in the account's own repository and says plainly what Proofline does and does not do. Drafts need a person's approval, and this application has no way to send." />
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <div className="space-y-6">
          <Panel title="Compose">
            <div className="space-y-3 px-4 py-3">
              <div><label htmlFor="o-acc" className={labelCls}>Account</label>
                <select id="o-acc" className={fieldCls} value={accountId} onChange={(e) => { setAccountId(e.target.value); setDraft(null); }}>{RANKED.map(({ p, score }) => <option key={p.id} value={p.id}>{p.company} · {score}</option>)}</select></div>
              <div><label htmlFor="o-kind" className={labelCls}>Message type</label>
                <select id="o-kind" className={fieldCls} value={kind} onChange={(e) => { const k = e.target.value as OutreachKind; setKind(k); setRole(ROLE[k]); setDraft(null); }}>{OUTREACH_KINDS.map((k) => <option key={k} value={k}>{OUTREACH_LABEL[k]}</option>)}</select></div>
              <div><label htmlFor="o-role" className={labelCls}>Recipient role</label><input id="o-role" className={fieldCls} value={role} onChange={(e) => setRole(e.target.value)} /></div>
              <label className={`flex items-center gap-2 text-[13px] ${env?.llm ? "" : "text-muted"}`} title={env?.llm ? "" : "Set ANTHROPIC_API_KEY to enable"}><input type="checkbox" disabled={!env?.llm} checked={useLlm} onChange={(e) => setUseLlm(e.target.checked)} className="accent-[#0c3b26]" />Tighten with an LLM {env?.llm ? "" : "(no key configured)"}</label>
              <Button variant="primary" onClick={() => void generate()} disabled={busy}>{busy ? "Writing…" : "Generate from evidence"}</Button>
              {p && <p className="border-t border-line pt-2 text-[12px] text-muted">Will cite: <span className="font-mono">{p.repo}</span>, its most recent substantive Terraform change, and counts read on {p.observedAt}.</p>}
            </div>
          </Panel>
          <Notice>The recipient role is a title, not a person. No names or addresses were looked up for this demo. Add a verified contact on the account before any message is approved.</Notice>
        </div>

        <div className="min-w-0 space-y-6">
          <Panel title={draft ? OUTREACH_LABEL[draft.kind] : "Draft"} aside={draft ? <><Chip>{STATUS[draft.status]}</Chip><span>{draft.generator === "llm" ? "LLM-edited" : "Template, from dataset fields"}</span></> : null}>
            {error && <div className="px-4 pt-3"><ErrorBox title="Could not generate the draft" onRetry={() => void generate()}>{error}</ErrorBox></div>}
            {!draft && !error && <Empty title="No draft yet">Choose an account and a message type, then generate. The text is editable before it goes for approval.</Empty>}
            {draft && (
              <div className="space-y-3 px-4 py-3">
                {notice && <Notice>{notice}</Notice>}
                {draft.kind !== "linkedin" && <div><label htmlFor="o-sub" className={labelCls}>Subject</label><input id="o-sub" className={fieldCls} value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} /></div>}
                <div><label htmlFor="o-body" className={labelCls}>Message · {draft.body.trim().split(/\s+/).length} words</label><textarea id="o-body" rows={16} className={`${fieldCls} leading-[1.6]`} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} /></div>
                <div><p className={labelCls}>Evidence this message relies on</p><ul className="space-y-0.5">{evidence.map((e) => <li key={e.url}><Ext href={e.url} mono>{e.label}</Ext></li>)}</ul></div>
                <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                  <Button onClick={() => void save("draft")}>Save draft</Button>
                  <Button variant="primary" onClick={() => void save("pending_approval")}>Request approval</Button>
                  <Button onClick={() => void navigator.clipboard.writeText(`${draft.subject ? draft.subject + "\n\n" : ""}${draft.body}`)}>Copy</Button>
                  <Button disabled title="Outbound sending is disabled in this build. There is no send endpoint.">Send (disabled)</Button>
                </div>
              </div>
            )}
          </Panel>

          <Panel title="Saved drafts and approvals" aside={<span>{saved.length}</span>}>
            {saved.length === 0 ? <Empty title="Nothing saved">Drafts you save or send for approval appear here and persist across reloads.</Empty> : (
              <ul className="divide-y divide-line">
                {saved.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                    <button className="min-w-0 text-left" onClick={() => { setDraft(d); setAccountId(d.accountId); setKind(d.kind); setRole(d.role); setEvidence([]); }}>
                      <span className="block truncate text-[13.5px] font-medium hover:underline">{prospectById(d.accountId)?.company} · {OUTREACH_LABEL[d.kind]}</span>
                      <span className="block truncate text-[12px] text-muted">{d.subject || d.body.slice(0, 70)} · {shortDate(d.updatedAt)}</span>
                    </button>
                    <span className="flex flex-wrap items-center gap-1.5">
                      <Chip tone={d.status === "approved" ? "good" : d.status === "rejected" ? "risk" : "plain"}>{STATUS[d.status]}</Chip>
                      {d.status === "pending_approval" && <><Button small onClick={() => void mutate({ type: "draft.status", id: d.id, status: "approved" }, "Approved. Still not sent: sending is disabled")}>Approve</Button><Button small variant="danger" onClick={() => void mutate({ type: "draft.status", id: d.id, status: "rejected" }, "Rejected")}>Reject</Button></>}
                      <Button small variant="ghost" onClick={() => void mutate({ type: "draft.delete", id: d.id }, "Draft deleted")}>Delete</Button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}

export default function OutreachPage() {
  return <Suspense fallback={null}><Studio /></Suspense>;
}
