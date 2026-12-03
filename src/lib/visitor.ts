import { randomBytes } from "node:crypto";

/**
 * Every browser gets its own workspace. The id is 128 random bits held in an httpOnly cookie,
 * so page scripts cannot read it and one visitor cannot guess another's. It is the only key
 * to a visitor's document: the server never accepts a workspace id from the request body.
 */
export const VISITOR_COOKIE = "reveng_vid";
const SHAPE = /^[a-f0-9]{32}$/;

export interface Visitor { id: string; setCookie: string | null }

export function visitorOf(req: Request): Visitor {
  const found = req.headers.get("cookie")?.match(/(?:^|;\s*)reveng_vid=([^;]+)/)?.[1];
  if (found && SHAPE.test(found)) return { id: found, setCookie: null };
  const id = randomBytes(16).toString("hex");
  const secure = req.headers.get("x-forwarded-proto") === "https" || req.url.startsWith("https:");
  return { id, setCookie: `${VISITOR_COOKIE}=${id}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000${secure ? "; Secure" : ""}` };
}
/** Adds the visitor cookie to a response when the visitor is new. */
export function withVisitor<T extends Response>(res: T, v: Visitor): T {
  if (v.setCookie) res.headers.append("set-cookie", v.setCookie);
  return res;
}
