import type { Db } from "../types";
import { buildSeed } from "../seed";
import { applyMutation, ValidationError, type Mutation } from "../reducer";
import { fileBackend } from "./file";
import { supabaseBackend } from "./supabase";

export const DB_VERSION = 6;
const MAX_DOC = 3_000_000;
export interface Backend { name: string; durable: boolean; read(): Promise<Db | null>; write(db: Db): Promise<void> }

const ID = /^[a-f0-9]{32}$/;
/** One document per visitor. The id comes from the visitor cookie, never from a request body. */
export function pickBackend(visitor: string, env: NodeJS.ProcessEnv = process.env): Backend {
  if (!ID.test(visitor)) throw new Error("Unknown visitor");
  if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) return supabaseBackend(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, visitor);
  return fileBackend(visitor, env.REVENG_DATA_DIR);
}

const chains = new Map<string, Promise<unknown>>();
function serial<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const next = (chains.get(key) ?? Promise.resolve()).then(fn, fn);
  const tail = next.catch(() => undefined);
  chains.set(key, tail);
  void tail.then(() => { if (chains.get(key) === tail) chains.delete(key); });
  return next;
}
/** A visitor who has changed nothing is served the seed without a row being written for them. */
export async function loadDb(visitor: string, backend: Backend = pickBackend(visitor)): Promise<Db> {
  const existing = await backend.read();
  if (existing && existing.version === DB_VERSION) return existing;
  return buildSeed();
}
export function mutateDb(visitor: string, m: Mutation, backend: Backend = pickBackend(visitor)): Promise<Db> {
  return serial(visitor, async () => {
    const next = applyMutation(await loadDb(visitor, backend), m);
    if (JSON.stringify(next).length > MAX_DOC) throw new ValidationError("This workspace is full. Remove something or reset it.");
    await backend.write(next);
    return next;
  });
}
/** scope "demo" restores only the demo workspace and keeps the visitor's live work. */
export function resetDb(visitor: string, scope: "all" | "demo" = "all", backend: Backend = pickBackend(visitor)): Promise<Db> {
  return serial(visitor, async () => {
    const seed = buildSeed();
    const next = scope === "demo" ? { ...(await loadDb(visitor, backend)), demo: seed.demo } : seed;
    await backend.write(next);
    return next;
  });
}
