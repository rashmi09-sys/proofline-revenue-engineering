import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import type { Db } from "../types";
import type { Backend } from "./index";

/**
 * One JSON file per visitor. Durable for `next dev` and `next start` on one machine.
 * On Vercel only the temp directory is writable and it is not durable or shared between
 * server instances, so set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY there instead.
 */
export function fileBackend(visitor: string, dir?: string): Backend {
  const temp = Boolean(process.env.VERCEL) && !dir;
  const root = dir ?? (temp ? path.join(os.tmpdir(), "reveng") : path.join(process.cwd(), ".data", "visitors"));
  const target = path.join(root, `${visitor}.json`);
  return {
    name: temp ? "temp file" : "local file",
    durable: !temp,
    async read() {
      try {
        return JSON.parse(await fs.readFile(target, "utf8")) as Db;
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw e;
      }
    },
    async write(db) {
      await fs.mkdir(root, { recursive: true });
      const tmp = `${target}.${process.pid}.tmp`;
      await fs.writeFile(tmp, JSON.stringify(db));
      await fs.rename(tmp, target);
    },
  };
}
