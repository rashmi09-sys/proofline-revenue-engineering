import puppeteer from "puppeteer-core";
import { writeFileSync } from "node:fs";
const BASE = "http://localhost:3111", OUT = process.argv[2], SHOTS = process.argv[3];
const ROUTES = [["/", "live"], ["/thesis", "live"], ["/experiments", "live"], ["/missions", "live"], ["/missions/fleetdm-fleet", "live"], ["/lab", "live"], ["/clinic", "live"], ["/rooms/room-fleetdm-fleet", "live"], ["/trust", "live"], ["/desk?d=deal-sim-orders", "demo"], ["/adoption", "demo"], ["/loop", "live"], ["/founder", "demo"], ["/playbook", "live"], ["/sources", "live"]];
await fetch(BASE + "/api/reset", { method: "POST" });
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 });
const res = {};
for (const [r, env] of ROUTES) {
  await p.evaluateOnNewDocument((env) => { try { localStorage.setItem("reveng.tour", "off"); localStorage.setItem("reveng.env", env); } catch {} }, env);
  await p.goto(BASE + r, { waitUntil: "networkidle0" }); await p.waitForSelector("main h1");
  const m = await p.evaluate(() => { const t = document.querySelector("main").innerText; return { chars: t.length, words: t.trim().split(/\s+/).length, height: document.documentElement.scrollHeight }; });
  const key = r.split("?")[0]; res[key] = m;
  await p.screenshot({ path: `${SHOTS}/${key === "/" ? "mission-control" : key.slice(1).replace(/\//g, "_")}.png` });
}
await b.close(); writeFileSync(OUT, JSON.stringify(res, null, 1));
console.log(Object.entries(res).map(([k, v]) => `${k} ${v.words}w ${v.height}px`).join("\n"));
