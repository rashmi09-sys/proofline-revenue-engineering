import type { Db } from "../types";
import { buildSeed } from "../seed";
import { applyMutation, type Mutation } from "../reducer";
import { fileBackend } from "./file";
import { supabaseBackend } from "./supabase";

export interface Backend {
  name: string;
  read(): Promise<Db | null>;
  write(db: Db): Promise<void>;
}

export function pickBackend(env: NodeJS.ProcessEnv = process.env): Backend {
  if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY)
    return supabaseBackend(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
  return fileBackend(env.REVOS_DATA_FILE);
}

// Serialise writes within one server process so two mutations cannot interleave.
let chain: Promise<unknown> = Promise.resolve();
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const next = chain.then(fn, fn);
  chain = next.catch(() => undefined);
  return next;
}

export async function loadDb(backend: Backend = pickBackend()): Promise<Db> {
  const existing = await backend.read();
  if (existing) return existing;
  const seed = buildSeed();
  await backend.write(seed);
  return seed;
}

export function mutateDb(m: Mutation, backend: Backend = pickBackend()): Promise<Db> {
  return serial(async () => {
    const db = await loadDb(backend);
    const next = applyMutation(db, m);
    await backend.write(next);
    return next;
  });
}

export function resetDb(backend: Backend = pickBackend()): Promise<Db> {
  return serial(async () => {
    const seed = buildSeed();
    await backend.write(seed);
    return seed;
  });
}
