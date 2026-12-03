import { NextResponse } from "next/server";
import { mutateDb } from "@/lib/store";
import { ValidationError, type Mutation } from "@/lib/reducer";
import { visitorOf, withVisitor } from "@/lib/visitor";
import { guard } from "@/lib/guard";

export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  const blocked = guard(req, true);
  if (blocked) return blocked;
  let m: Mutation;
  try { m = (await req.json()) as Mutation; } catch { return NextResponse.json({ error: "Body must be JSON" }, { status: 400 }); }
  if (!m || typeof m.type !== "string") return NextResponse.json({ error: "Missing mutation type" }, { status: 400 });
  const v = visitorOf(req);
  try {
    return withVisitor(NextResponse.json({ db: await mutateDb(v.id, m) }), v);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: e instanceof ValidationError ? 400 : 500 });
  }
}
