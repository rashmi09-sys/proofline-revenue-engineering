import { NextResponse } from "next/server";
import { mutateDb } from "@/lib/store";
import { uid, ValidationError } from "@/lib/reducer";
import { guard } from "@/lib/guard";
import { visitorOf, withVisitor } from "@/lib/visitor";
import { parseImport, type Comparison } from "@/lib/compare";

export const dynamic = "force-dynamic";

/**
 * Imports evaluation results (CSV or JSON) into the caller's own workspace.
 * Imported rows are always stored as measured customer data; the simulated example exists only in the demo seed.
 */
export async function POST(req: Request) {
  const blocked = guard(req, true);
  if (blocked) return blocked;
  const v = visitorOf(req);
  const body = (await req.json().catch(() => ({}))) as { env?: string; name?: string; source?: string; text?: string };
  const name = String(body.name ?? "").trim().slice(0, 120), source = String(body.source ?? "").trim().slice(0, 300);
  if (!name) return NextResponse.json({ error: "Give the comparison a name" }, { status: 400 });
  if (!source) return NextResponse.json({ error: "Say where these results came from" }, { status: 400 });
  const parsed = parseImport(String(body.text ?? ""));
  if (!parsed.findings.length) return NextResponse.json({ error: parsed.errors[0] ?? "No findings were found", errors: parsed.errors }, { status: 400 });
  const item: Comparison = { id: uid("cmp"), name, source, importedAt: new Date().toISOString(), basis: "customer", findings: parsed.findings, timings: parsed.timings };
  try {
    const db = await mutateDb(v.id, { type: "add", env: body.env === "demo" ? "demo" : "live", collection: "comparisons", item: item as unknown as Record<string, unknown> });
    return withVisitor(NextResponse.json({ id: item.id, db, imported: parsed.findings.length, skipped: parsed.errors }), v);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: e instanceof ValidationError ? 400 : 500 });
  }
}
