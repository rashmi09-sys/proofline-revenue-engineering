import { NextResponse } from "next/server";
import { resetDb } from "@/lib/store";
import { visitorOf, withVisitor } from "@/lib/visitor";
import { guard } from "@/lib/guard";

export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  const blocked = guard(req, true);
  if (blocked) return blocked;
  const v = visitorOf(req);
  const body = (await req.json().catch(() => ({}))) as { scope?: string };
  try { return withVisitor(NextResponse.json({ db: await resetDb(v.id, body.scope === "demo" ? "demo" : "all") }), v); } catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 500 }); }
}
