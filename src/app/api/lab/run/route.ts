import { NextResponse } from "next/server";
import { runScenario, scenarioById } from "@/lib/lab";
import { mutateDb } from "@/lib/store";
import { uid } from "@/lib/reducer";
import { visitorOf, withVisitor } from "@/lib/visitor";
import { guard } from "@/lib/guard";

export const dynamic = "force-dynamic";

/** Runs the local evaluation simulator and appends a run record. A rerun never overwrites an earlier run. */
export async function POST(req: Request) {
  const blocked = guard(req, true);
  if (blocked) return blocked;
  const body = (await req.json().catch(() => ({}))) as { scenarioId?: string; variant?: string; env?: string };
  if (!body.scenarioId || !scenarioById(body.scenarioId)) return NextResponse.json({ error: "Unknown scenario" }, { status: 404 });
  if (body.variant !== "head" && body.variant !== "fix") return NextResponse.json({ error: "Variant must be head or fix" }, { status: 400 });
  const env = body.env === "demo" ? "demo" : "live";
  const v = visitorOf(req);
  try {
    const result = runScenario(body.scenarioId, body.variant);
    const run = { id: uid("run"), scenarioId: body.scenarioId, variant: body.variant, at: new Date().toISOString(), outcome: result.outcome, findings: result.findings.map((f) => f.title), engine: result.engine };
    const db = await mutateDb(v.id, { type: "add", env, collection: "labRuns", item: run });
    return withVisitor(NextResponse.json({ result, run, db, engine: result.engine }), v);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
