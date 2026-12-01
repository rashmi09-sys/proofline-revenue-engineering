import { NextResponse } from "next/server";
import { mutateDb } from "@/lib/store";
import type { Mutation } from "@/lib/reducer";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let m: Mutation;
  try {
    m = (await req.json()) as Mutation;
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  if (!m || typeof m.type !== "string") return NextResponse.json({ error: "Missing mutation type" }, { status: 400 });
  try {
    const db = await mutateDb(m);
    return NextResponse.json({ db });
  } catch (e) {
    const msg = (e as Error).message;
    const client = /^(Unknown|Empty)/.test(msg);
    return NextResponse.json({ error: msg }, { status: client ? 400 : 500 });
  }
}
