import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import type { Db } from "../types";
import type { Backend } from "./index";

/**
 * JSON file on local disk. Durable for `next dev` and `next start` on one machine.
 * On Vercel the filesystem is read-only apart from the temp directory, which is not
 * durable, so set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY there instead.
 */
export function fileBackend(file?: string): Backend {
  const target =
    file ?? (process.env.VERCEL ? path.join(os.tmpdir(), "reveng-db.json") : path.join(process.cwd(), ".data", "db.json"));
  return {
    name: process.env.VERCEL && !file ? "temp file" : "local file",
    durable: !(process.env.VERCEL && !file),
    async read() {
      try {
        return JSON.parse(await fs.readFile(target, "utf8")) as Db;
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw e;
      }
    },
    async write(db) {
      await fs.mkdir(path.dirname(target), { recursive: true });
      const tmp = `${target}.${process.pid}.tmp`;
      await fs.writeFile(tmp, JSON.stringify(db));
      await fs.rename(tmp, target);
    },
  };
}
