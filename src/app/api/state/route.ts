import { NextResponse } from "next/server";
import { loadDb, pickBackend } from "@/lib/store";
import { prooflineConfig } from "@/lib/proofline";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const backend = pickBackend();
    const db = await loadDb(backend);
    return NextResponse.json({
      db,
      env: {
        storage: backend.name,
        demoModeDefault: process.env.DEMO_MODE !== "off",
        githubToken: Boolean(process.env.GITHUB_TOKEN),
        llm: Boolean(process.env.ANTHROPIC_API_KEY),
        proofline: Boolean(prooflineConfig()),
      },
    });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
