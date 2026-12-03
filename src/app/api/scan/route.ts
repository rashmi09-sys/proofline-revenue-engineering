import { NextResponse } from "next/server";
import { loadDb, mutateDb } from "@/lib/store";
import { visitorOf, withVisitor } from "@/lib/visitor";
import { guard } from "@/lib/guard";
import { ScanError, fit, missionFromScan, missionIdFor, parseRepo, scanRepo, type ScanStep } from "@/lib/scan";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Reads one public GitHub repository and adds a mission built from it to the live workspace.
 * Read-only against GitHub. A repository that already has a mission is returned, not rescanned.
 * With { stream: true } the response is newline-delimited JSON: one line per step as the data arrives, then the result.
 */
export async function POST(req: Request) {
  const blocked = guard(req, true);
  if (blocked) return blocked;
  const v = visitorOf(req);
  const body = (await req.json().catch(() => ({}))) as { repo?: string; stream?: boolean };
  const run = async (onStep: (s: ScanStep) => void) => {
    const repo = parseRepo(String(body.repo ?? ""));
    const db0 = await loadDb(v.id);
    const existing = db0.live.missions.find((m) => m.repo.toLowerCase() === repo.toLowerCase() || m.id === missionIdFor(repo));
    if (existing) return { id: existing.id, db: db0, existing: true };
    const scan = await scanRepo(repo, fetch, process.env.GITHUB_TOKEN ?? "", new Date(), onStep);
    const mission = missionFromScan(scan);
    const verdict = fit(scan);
    onStep({ id: "verdict", label: "Verdict", detail: `${verdict.label} — ${verdict.why}` });
    const db = await mutateDb(v.id, { type: "add", env: "live", collection: "missions", item: mission as unknown as Record<string, unknown> });
    return { id: mission.id, db, existing: false };
  };
  if (!body.stream) {
    try { return withVisitor(NextResponse.json(await run(() => {})), v); }
    catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: e instanceof ScanError ? e.status : 500 }); }
  }
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(c) {
      const send = (o: unknown) => c.enqueue(enc.encode(JSON.stringify(o) + "\n"));
      try { send({ done: await run((step) => send({ step })) }); }
      catch (e) { send({ error: (e as Error).message }); }
      c.close();
    },
  });
  return withVisitor(new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } }), v);
}
