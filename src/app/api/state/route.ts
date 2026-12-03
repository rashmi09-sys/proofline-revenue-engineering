import { NextResponse } from "next/server";
import { loadDb, pickBackend } from "@/lib/store";
import { prooflineConfig } from "@/lib/proofline";
import { visitorOf, withVisitor } from "@/lib/visitor";
import { guard } from "@/lib/guard";

export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const blocked = guard(req, false);
  if (blocked) return blocked;
  const v = visitorOf(req);
  try {
    const backend = pickBackend(v.id);
    return withVisitor(NextResponse.json({ db: await loadDb(v.id, backend), env: { storage: backend.name, durable: backend.durable, proofline: Boolean(prooflineConfig()), locked: Boolean(process.env.REVENG_ACCESS_KEY), github: Boolean(process.env.GITHUB_TOKEN) } }), v);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
