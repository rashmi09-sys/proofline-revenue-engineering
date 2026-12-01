"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useDb } from "@/components/db";
import { useCommand, MOD } from "@/components/palette";
import { I, type IconName } from "@/components/icons";
import { activityText } from "@/components/shell";
import { PROSPECTS } from "@/lib/prospects";
import { fit } from "@/lib/scan";
import { signals, stack } from "@/lib/intel";
import { roomSummary } from "@/lib/rules";

const TONE = { go: "bg-ok", plain: "bg-fg3", risk: "bg-risk" } as const;
type Row = { id: string; group: string; icon: IconName; title: string; meta: string; tag?: { label: string; tone: keyof typeof TONE }; trail?: string; href?: string; act?: { label: string; run: () => void }; preview: React.ReactNode };

export default function Overview() {
  const { ws, db, env } = useDb();
  const cmd = useCommand();
  const router = useRouter();
  const [sel, setSel] = useState(0);

  const rows: Row[] = useMemo(() => {
    if (!ws) return [];
    const name = (id: string) => ws.missions.find((m) => m.id === id)?.company ?? id;
    const out: Row[] = [];
    const missions = [...ws.missions].sort((a, b) => (b.scan?.scannedAt ?? "").localeCompare(a.scan?.scannedAt ?? "")).slice(0, 5);
    for (const m of missions) { const v = m.scan ? fit(m.scan) : null; out.push({ id: m.id, group: "Recently researched", icon: "repo", title: m.company, meta: m.repo || "no repository", tag: v ? { label: v.label, tone: v.tone } : undefined, trail: m.status, href: `/discover?c=${m.id}`,
      preview: (<>
        <p className="text-[11.5px] text-fg3">{m.basis === "simulated" ? "Simulated account" : m.scan?.source === "live" ? "Read live from GitHub" : "From the repository scan"}{m.scan ? ` · ${m.scan.scannedAt.slice(0, 10)}` : ""}</p>
        <h2 className="mt-0.5 text-[15px]">{m.company}</h2>
        {v && <p className="mt-2 text-[12.5px] text-fg2"><span className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle ${TONE[v.tone]}`} /><span className="text-fg">{v.label}.</span> {v.why}</p>}
        <div className="mt-3 flex flex-wrap gap-1">{stack(m).slice(0, 8).map((s) => <span key={s} className="rounded-[5px] border border-line px-1.5 py-0.5 text-[11.5px] text-fg2">{s}</span>)}</div>
        <ul className="mt-4 space-y-1.5">{signals(m).slice(0, 4).map((s) => <li key={s.label} className="flex items-center gap-2 text-[12.5px]"><span className={s.state === "yes" ? "text-ok" : s.state === "no" ? "text-fg3" : "text-warn"}>{s.state === "yes" ? <I.check size={13} /> : s.state === "no" ? <I.x size={13} /> : <span className="block w-[13px] text-center">?</span>}</span><span className={s.state === "no" ? "text-fg3" : ""}>{s.label}</span></li>)}</ul>
        <p className="mt-4 border-t border-line pt-3 text-[12.5px]"><span className="text-fg3">Next · </span>{m.nextAction}</p>
      </>) }); }
    const prospects = PROSPECTS.filter((p) => !db?.live.missions.some((m) => m.repo.toLowerCase() === p.repo.toLowerCase())).map((p) => ({ p, ecs: p.awsFamilies.find(([k]) => k === "ecs")?.[1] ?? 0 })).filter((x) => x.ecs > 0).sort((a, b) => (b.p.workflowsTerraform ? 1 : 0) - (a.p.workflowsTerraform ? 1 : 0) || b.p.tfCommits90d - a.p.tfCommits90d).slice(0, 4);
    for (const { p, ecs } of prospects) out.push({ id: `p-${p.id}`, group: "Worth investigating", icon: "bolt", title: p.company, meta: p.repo, trail: `${ecs} ECS · ${p.tfCommits90d} infra commits`, act: { label: "Analyse", run: () => cmd.open(p.repo) },
      preview: (<>
        <p className="text-[11.5px] text-fg3">Not analysed yet · dataset of 29 Nov 2026</p><h2 className="mt-0.5 text-[15px]">{p.company}</h2>
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-[12.5px]">{([["ECS resources", ecs], ["Terraform files", p.tfFiles], ["Workflows running Terraform", p.workflowsTerraform], ["Infra commits, 90 days", p.tfCommits90d]] as const).map(([k, v]) => <div key={k}><dt className="text-fg3">{k}</dt><dd className="num text-fg">{v}</dd></div>)}</dl>
        <p className="mt-4 text-[12.5px] text-fg2">ECS in the repository is why it is listed. It is not a sign they want to buy. Analysing reads the repository again, live.</p>
      </>) });
    for (const r of ws.rooms) { const s = roomSummary(r.criteria); const open = r.blockers.filter((b) => !b.resolved).length + s.blocked; out.push({ id: r.id, group: "Evaluations and blockers", icon: "target", title: name(r.missionId), meta: `${s.passed}/${r.criteria.length} criteria passed`, tag: open ? { label: `${open} blocked`, tone: "risk" } : undefined, trail: r.status, href: `/rooms/${r.id}`,
      preview: (<>
        <p className="text-[11.5px] text-fg3">Evaluation · {r.status}{r.status === "draft" ? " · not counted as active" : ""}</p><h2 className="mt-0.5 text-[15px]">{name(r.missionId)}</h2>
        <div className="mt-3 flex h-1.5 gap-0.5 overflow-hidden rounded-full">{r.criteria.map((c) => <i key={c.id} className={`flex-1 ${c.state === "passed" ? "bg-ok" : c.state === "unverified" ? "bg-active" : "bg-risk"}`} />)}</div>
        <p className="num mt-2 text-[12.5px] text-fg2">{s.passed} passed · {s.failed} not met · {s.blocked} blocked · {s.unverified} unverified</p>
        <ul className="mt-3 space-y-1.5 text-[12.5px]">{r.criteria.filter((c) => c.state === "blocked" || c.state === "failed").slice(0, 3).map((c) => <li key={c.id} className="flex gap-2"><I.alert size={13} className="mt-0.5 text-risk" /><span>{c.text}</span></li>)}</ul>
        <p className="mt-3 text-[12.5px] text-fg2">Decision owner: {r.decisionOwner || "not named"}</p>
      </>) }); }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ws, db]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || document.querySelector('[role="dialog"]')) return;
      if (e.key === "j" || e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(rows.length - 1, s + 1)); }
      else if (e.key === "k" || e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
      else if (e.key === "Enter" && t.tagName !== "BUTTON" && t.tagName !== "A") { const r = rows[sel]; if (r?.href) router.push(r.href); else r?.act?.run(); }
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [rows, sel, router]);
  if (!ws || !db) return null;

  const today = new Date().toISOString().slice(0, 10);
  const next = (() => {
    const d = ws.deals.find((x) => x.approval === "requested");
    if (d) return { who: ws.missions.find((m) => m.id === d.missionId)?.company ?? "", text: "A packaging request is waiting for the founder", why: "The proposal cannot go out until it is decided", href: `/desk?d=${d.id}` };
    const m = [...ws.missions].filter((x) => x.status !== "parked" && x.nextAction).sort((a, b) => (a.nextDue || "9").localeCompare(b.nextDue || "9"))[0];
    return m ? { who: m.company, text: m.nextAction, why: m.nextDue ? (m.nextDue < today ? `Overdue since ${m.nextDue}` : `Due ${m.nextDue}`) : "No date set", href: `/discover?c=${m.id}` } : null;
  })();
  const activity = db.audit.filter((a) => a.env === env).slice(0, 5);
  const cur = rows[Math.min(sel, rows.length - 1)];
  const quick: [string, string, IconName][] = [["Analyse a repository", "analyse", "repo"], ["Run a simulation", "simulation", "play"], ["Create an evaluation", "evaluation", "target"], ["Prepare outreach", "outreach", "mail"]];
  let group = "";

  return (
    <div className="flex h-full">
      <div className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[780px] px-4 pb-20 pt-8 sm:px-8">
          <h1 className="text-[15px] text-fg2"><span className="text-fg">Find teams Proofline can help, prove it on their stack, carry it to a decision.</span></h1>
          <button onClick={() => cmd.open()} className="group mt-4 flex h-[52px] w-full items-center gap-3 rounded-[12px] border border-line2 bg-raised px-4 text-left transition-colors duration-150 hover:border-accentfg/50" style={{ boxShadow: "0 1px 0 rgba(255,255,255,0.03) inset" }}>
            <I.search size={17} className="text-fg3" /><span className="flex-1 text-[15px] text-fg3">Paste a GitHub repository, search an account, or run a command…</span><span className="flex gap-1"><span className="kbd">{MOD}</span><span className="kbd">K</span></span>
          </button>
          <div className="mt-2.5 flex flex-wrap gap-1.5">{quick.map(([label, q, icon]) => { const Ico = I[icon]; return <button key={label} onClick={() => cmd.open(q)} className="flex h-7 items-center gap-1.5 rounded-[7px] border border-line px-2 text-[12.5px] text-fg2 transition-colors duration-100 hover:border-line2 hover:bg-hover hover:text-fg"><Ico size={13} />{label}</button>; })}</div>

          {next && (
            <button onClick={() => router.push(next.href)} className="group mt-7 flex w-full items-center gap-3 rounded-[10px] border border-line bg-raised px-3.5 py-3 text-left transition-colors duration-100 hover:border-line2">
              <span className="h-8 w-[3px] shrink-0 rounded-full bg-accent" />
              <span className="min-w-0 flex-1"><span className="flex items-center gap-2 text-[11.5px] text-fg3"><span className="text-accentfg">Next</span>{next.who}<span>·</span>{next.why}</span><span className="mt-0.5 block truncate text-[13.5px] text-fg">{next.text}</span></span>
              <span className="flex items-center gap-1.5 text-[12px] text-fg3 group-hover:text-fg">Open<I.right size={12} /></span>
            </button>)}

          <div className="mt-6" role="listbox" aria-label="Workspace">
            {rows.map((r, i) => { const head = r.group !== group; group = r.group; const Ico = I[r.icon]; const on = i === Math.min(sel, rows.length - 1); return (
              <div key={r.id}>
                {head && <p className="mt-5 flex items-center justify-between border-b border-line px-2 pb-1.5 text-[12px] text-fg3"><span>{r.group}</span><span className="num">{rows.filter((x) => x.group === r.group).length}</span></p>}
                <div role="option" aria-selected={on} tabIndex={0} onMouseEnter={() => setSel(i)} onFocus={() => setSel(i)} onClick={() => (r.href ? router.push(r.href) : r.act?.run())} className={`group flex h-9 cursor-pointer items-center gap-2.5 rounded-[6px] px-2 ${on ? "bg-hover" : ""}`}>
                  <Ico size={14} className={on ? "text-accentfg" : "text-fg3"} />
                  <span className="shrink-0 font-[450]">{r.title}</span>
                  <span className="mono hidden min-w-0 truncate text-[11.5px] text-fg3 sm:block">{r.meta}</span>
                  <span className="ml-auto flex shrink-0 items-center gap-3 text-[12px] text-fg2">
                    {r.tag && <span className="flex items-center gap-1.5"><span className={`h-1.5 w-1.5 rounded-full ${TONE[r.tag.tone]}`} />{r.tag.label}</span>}
                    {r.act ? <button onClick={(e) => { e.stopPropagation(); r.act!.run(); }} className={`h-6 rounded-[5px] border border-line2 px-2 text-fg ${on ? "opacity-100" : "opacity-0"} transition-opacity duration-100 focus:opacity-100`}>{r.act.label}</button> : null}
                    {r.trail && <span className="hidden w-[150px] truncate text-right text-fg3 md:block">{r.trail}</span>}
                  </span>
                </div>
              </div>); })}

            <p className="mt-5 flex items-center justify-between border-b border-line px-2 pb-1.5 text-[12px] text-fg3"><span>Recent activity</span><span className="num">{activity.length}</span></p>
            {activity.length === 0 ? <p className="px-2 py-3 text-[12.5px] text-fg3">Nothing yet in this workspace. Changes you make are recorded here.</p> : activity.map((a, i) => <p key={i} className="flex h-8 items-center gap-2.5 px-2 text-[12.5px] text-fg2"><I.clock size={13} className="text-fg3" /><span className="truncate">{activityText(a)}</span><span className="num ml-auto text-fg3">{a.at.slice(11, 16)} UTC</span></p>)}
          </div>
          <p className="mt-6 flex items-center gap-3 px-2 text-[11.5px] text-fg3"><span className="flex items-center gap-1"><span className="kbd">J</span><span className="kbd">K</span>move</span><span className="flex items-center gap-1"><span className="kbd">↵</span>open</span><span className="flex items-center gap-1"><span className="kbd">G</span><span className="kbd">D</span>go to Discover</span><span className="flex items-center gap-1"><span className="kbd">/</span>command</span></p>
        </div>
      </div>
      <aside className="hidden w-[340px] shrink-0 overflow-y-auto border-l border-line p-5 xl:block" aria-label="Preview">
        <p className="mb-3 flex items-center gap-1.5 text-[11.5px] text-fg3"><I.panel size={12} />Preview</p>
        {cur ? <div key={cur.id} className="fade">{cur.preview}</div> : <p className="text-fg3">Select a row.</p>}
      </aside>
    </div>
  );
}
