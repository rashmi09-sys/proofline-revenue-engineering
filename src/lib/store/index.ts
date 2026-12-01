import type { Db } from "../types";
import { buildSeed } from "../seed";
import { applyMutation, type Mutation } from "../reducer";
import { fileBackend } from "./file";
import { supabaseBackend } from "./supabase";

export interface Backend { name: string; durable: boolean; read(): Promise<Db | null>; write(db: Db): Promise<void> }

export function pickBackend(env: NodeJS.ProcessEnv = process.env): Backend {
  if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) return supabaseBackend(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
  return fileBackend(env.REVENG_DATA_FILE);
}

let chain: Promise<unknown> = Promise.resolve();
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const next = chain.then(fn, fn);
  chain = next.catch(() => undefined);
  return next;
}
export async function loadDb(backend: Backend = pickBackend()): Promise<Db> {
  const existing = await backend.read();
  if (existing && existing.version === 4) return existing;
  const seed = buildSeed();
  await backend.write(seed);
  return seed;
}
export function mutateDb(m: Mutation, backend: Backend = pickBackend()): Promise<Db> {
  return serial(async () => {
    const next = applyMutation(await loadDb(backend), m);
    await backend.write(next);
    return next;
  });
}
export function resetDb(backend: Backend = pickBackend()): Promise<Db> {
  return serial(async () => { const seed = buildSeed(); await backend.write(seed); return seed; });
}
