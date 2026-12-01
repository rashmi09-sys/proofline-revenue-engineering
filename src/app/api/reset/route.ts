import { NextResponse } from "next/server";
import { resetDb } from "@/lib/store";
import { guard } from "@/lib/guard";

export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  const blocked = guard(req, true);
  if (blocked) return blocked;
  try { return NextResponse.json({ db: await resetDb() }); } catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 500 }); }
}
