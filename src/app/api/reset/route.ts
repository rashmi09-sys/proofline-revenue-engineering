import { NextResponse } from "next/server";
import { resetDb } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    return NextResponse.json({ db: await resetDb() });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
