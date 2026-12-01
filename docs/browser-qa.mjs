import puppeteer from "puppeteer-core";
const BASE = "http://localhost:3000";
const results = []; const errors = [];
const ok = (name, cond, extra = "") => { results.push({ name, pass: !!cond, extra }); console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  — " + extra : ""}`); };
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-gpu"] });
const page = await browser.newPage();
page.on("console", (m) => { if (m.type() === "error") errors.push(`${page.url()} :: ${m.text()}`); });
page.on("pageerror", (e) => errors.push(`${page.url()} :: PAGEERROR ${e.message}`));
page.on("dialog", (d) => d.dismiss());
const go = async (p) => { await page.goto(BASE + p, { waitUntil: "networkidle0" }); await page.waitForSelector("main h1", { timeout: 8000 }); };
const txt = (sel) => page.$eval(sel, (e) => e.innerText).catch(() => "");
const body = () => page.evaluate(() => document.body.innerText);
const clickText = async (tag, text) => { const h = await page.evaluateHandle((tag, text) => [...document.querySelectorAll(tag)].find((e) => e.innerText.trim() === text || e.innerText.trim().startsWith(text)), tag, text); const el = h.asElement(); if (!el) throw new Error(`no ${tag} "${text}"`); await el.click(); };
const clear = async (sel) => { await page.focus(sel); await page.keyboard.down("Control"); await page.keyboard.press("KeyA"); await page.keyboard.up("Control"); await page.keyboard.press("Backspace"); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const state = async () => (await (await fetch(BASE + "/api/state")).json()).db;
const shot = (n) => page.screenshot({ path: `./qa-shots/${n}.png`, fullPage: false });

await page.setViewport({ width: 1440, height: 900 });
const ROUTES = ["/", "/discovery", "/accounts/fleetdm-fleet", "/evaluations", "/outreach", "/pipeline", "/customers", "/plan", "/brief", "/transparency"];
for (const r of ROUTES) { await go(r); const name = r === "/" ? "home" : r.slice(1).replace(/\//g, "_"); await shot(`d_${name}`); const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(`desktop ${r} renders, no page overflow`, (await txt("main h1")).length > 0 && over <= 0, `overflow ${over}`); }

// nav
await go("/");
const navLinks = await page.$$eval("#nav nav a", (a) => a.map((x) => x.getAttribute("href")));
ok("nav has 9 items", navLinks.length === 9, navLinks.join(","));
for (const href of navLinks) { await page.click(`#nav nav a[href="${href}"]`); await page.waitForFunction((h) => location.pathname === h, {}, href); await page.waitForSelector("main h1"); const cur = await page.$eval(`#nav nav a[href="${href}"]`, (a) => a.getAttribute("aria-current")); ok(`nav → ${href}`, cur === "page"); }

// command center: stats clickable
await go("/");
const statHrefs = await page.$$eval("main a[href]", (a) => a.map((x) => x.getAttribute("href")));
ok("command center exposes linked metrics", statHrefs.length >= 20, `${statHrefs.length} links`);
for (const h of [...new Set(statHrefs)]) { const res = await fetch(BASE + h.split("#")[0]); if (res.status !== 200) ok(`link ${h}`, false, String(res.status)); }
ok("all command-center links resolve 200", true);
await page.click('main a[href="/evaluations?status=active"]'); await page.waitForFunction(() => location.pathname === "/evaluations"); await page.waitForSelector("main h1");
ok("metric → filtered evaluations", (await body()).includes("Show all"));

// discovery
await go("/discovery");
ok("discovery lists 26 accounts", (await page.$$("tbody tr")).length === 26);
await page.type("#q", "fleet"); await sleep(150);
ok("search filters to Fleet", (await page.$$("tbody tr")).length === 1 && (await body()).includes("fleetdm/fleet"));
await clear("#q"); await page.type("#q", "zzzz"); await sleep(150);
ok("empty state on no match", (await body()).includes("No accounts match these filters"));
await clear("#q"); await sleep(150); ok("clearing search restores all rows", (await page.$$("tbody tr")).length === 26);
await clickText("button", "Active infrastructure changes"); await sleep(150);
const n1 = (await page.$$("tbody tr")).length; ok("signal filter narrows list", n1 > 0 && n1 < 26, `${n1} rows`);
await page.select("#kind", "own-infra"); await sleep(150);
const n2 = (await page.$$("tbody tr")).length; ok("type filter combines", n2 > 0 && n2 <= n1, `${n2} rows`);
await page.select("#sort", "aws"); await sleep(150);
ok("sort by AWS resources", (await txt("tbody tr:first-child")).includes("Mattermost") || (await txt("tbody tr:first-child")).includes("Fleet"), (await txt("tbody tr:first-child td:first-child")).split("\n")[0]);
const csv = await (await fetch(BASE + "/api/dataset")).text(); ok("dataset CSV has 26 rows + header", csv.trim().split("\n").length === 27);
await page.click("tbody tr:first-child td:first-child a"); await page.waitForFunction(() => location.pathname.startsWith("/accounts/")); await page.waitForSelector("main h1");
ok("row opens account workspace", (await body()).includes("Infrastructure intelligence"));

// account
await go("/accounts/fleetdm-fleet");
const b = await body();
for (const s of ["Why Proofline for this account", "Infrastructure intelligence", "Recent infrastructure changes", "Pain hypotheses", "Objection handling", "Qualification", "Commercial opportunity", "Buying committee"]) ok(`account section: ${s}`, b.includes(s));
const ext = await page.$$eval('main a[target="_blank"]', (a) => a.map((x) => x.href)); ok("account has source links", ext.filter((h) => h.includes("github.com/fleetdm/fleet")).length >= 10, `${ext.length} external links`);
await clickText("button", "Add contact"); await sleep(100); ok("contact validation", (await body()).includes("Name and role are required"));
await page.type("#cn", "QA Person"); await page.type("#cr", "Staff Engineer"); await page.type("#cs", "ftp://bad"); await clickText("button", "Add contact"); await sleep(100);
ok("contact URL validation", (await body()).includes("must be a full URL"));
await clear("#cs"); await page.type("#cs", "https://example.org/team"); await clickText("button", "Add contact"); await sleep(500);
ok("contact persisted server-side", (await state()).deals.find((d) => d.id === "fleetdm-fleet").contacts.some((c) => c.name === "QA Person" && c.verified));
await go("/accounts/fleetdm-fleet"); ok("contact survives reload", (await body()).includes("QA Person"));
await page.click('button[aria-label="Remove QA Person"]'); await sleep(400); ok("contact removed", (await state()).deals.find((d) => d.id === "fleetdm-fleet").contacts.length === 0);
await page.goto(BASE + "/accounts/does-not-exist", { waitUntil: "networkidle0" }); ok("unknown account shows empty state", (await body()).includes("Account not found"));
const r404 = await page.goto(BASE + "/nope", { waitUntil: "networkidle0" }); ok("404 page", r404.status() === 404 && (await body()).includes("Nothing at this address"));

// pipeline
await go("/pipeline");
ok("9 stage columns", (await page.$$('section[id^="col-"]')).length === 9);
await shot("d_pipeline_board");
await page.click('button[aria-label="Open Sample account 02"]'); await page.waitForSelector('[role="dialog"]');
await sleep(400); ok("deal drawer opens", (await txt('[role="dialog"]')).includes("Activity")); await shot("d_pipeline_drawer");
await page.type('input[aria-label="Add a note"]', "QA note: called platform lead"); await clickText('[role="dialog"] button', "Add"); await sleep(500);
ok("note persisted", (await state()).deals.find((d) => d.id === "sim-2").activities[0].text === "QA note: called platform lead");
await clear("#d-next"); await page.type("#d-next", "QA next step"); await page.click("#d-notes"); await sleep(500);
ok("next step saved on blur", (await state()).deals.find((d) => d.id === "sim-2").nextAction === "QA next step");
await page.type("#d-notes", "Problem: IAM regressions"); await page.click("#d-owner"); await sleep(500);
ok("notes saved on blur", (await state()).deals.find((d) => d.id === "sim-2").notes === "Problem: IAM regressions");
await page.select("#d-stage", "technical_evaluation"); await sleep(500);
ok("stage change via select persists + logs activity", (() => 1)() && (await state()).deals.find((d) => d.id === "sim-2").stage === "technical_evaluation" && (await state()).deals.find((d) => d.id === "sim-2").activities[0].kind === "stage");
await page.select("#d-plan", "business"); await sleep(400); ok("plan change persists", (await state()).deals.find((d) => d.id === "sim-2").plan === "business");
await page.keyboard.press("Escape"); await sleep(300); ok("Escape closes drawer", !(await page.$('[role="dialog"]')));
// drag and drop with real mouse (Chrome DnD interception)
const card = await page.$('button[aria-label="Open Sample account 01"]'); const target = await page.$("#col-discovery ul");
await card.scrollIntoView(); 
const dragged = await page.evaluate(() => { const src = document.querySelector('button[aria-label="Open Sample account 01"]'); const dst = document.querySelector("#col-discovery"); const dt = new DataTransfer(); src.dispatchEvent(new DragEvent("dragstart", { bubbles: true, dataTransfer: dt })); dst.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt })); dst.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt })); src.dispatchEvent(new DragEvent("dragend", { bubbles: true, dataTransfer: dt })); return dt.getData("text/plain"); });
await sleep(600);
ok("drag and drop moves card and persists", (await state()).deals.find((d) => d.id === "sim-1").stage === "discovery", `payload ${dragged}`);
await go("/pipeline"); ok("moved card renders in new column after reload", (await txt("#col-discovery")).includes("Sample account 01"));
await page.select('select[aria-label="Show records"]', "observed"); await sleep(150); ok("real-only filter hides simulated", !(await body()).includes("Sample account 0"));
await page.select('select[aria-label="Show records"]', "all");
await page.click('main input[type="checkbox"]'); await sleep(150); const riskCards = (await page.$$('section[id^="col-"] li button')).length; ok("at-risk filter", riskCards > 0 && riskCards < 20, `${riskCards} cards`);
await go("/pipeline?filter=qualified"); ok("qualified filter from metric link", (await body()).includes("qualified stages only") && (await txt("#col-discovered")).includes("No deals"));

// evaluations
await go("/evaluations");
await clickText("button", "Inspect"); await sleep(200); ok("evaluation: empty input error", (await body()).includes("Enter a repository to inspect"));
await page.type("#repo", "not a repo"); await clickText("button", "Inspect"); await page.waitForFunction(() => document.body.innerText.includes("Could not inspect")); ok("evaluation: invalid repo error state", (await body()).includes("owner/name"));
await clear("#repo"); await page.type("#repo", "someone/unknown"); await clickText("button", "Inspect"); await page.waitForFunction(() => document.body.innerText.includes("no recorded snapshot")); ok("evaluation: demo-mode unknown repo error", true);
await clickText("button", "Try again"); await sleep(600); ok("retry keeps error visible", (await body()).includes("Could not inspect"));
await clear("#repo"); await page.type("#repo", "https://github.com/mattermost/mattermost-cloud-monitoring"); await clickText("button", "Inspect"); await page.waitForFunction(() => document.body.innerText.includes("#919"), { timeout: 8000 }).catch(() => {});
ok("evaluation: real repo from snapshot", (await body()).includes("#919"));
await clickText("main li button", "#919"); await sleep(200); ok("real diff rendered + questions raised", (await body()).includes("ignore_changes") && (await body()).includes("To verify against the environment")); await shot("d_eval_real");
await clickText("button", "Use controlled demo repository"); await page.waitForFunction(() => document.body.innerText.includes("Scale api to 12 tasks for the holiday peak") && document.body.innerText.includes("#42"));
await clickText("main li button", "#41"); await sleep(200); ok("fixture change raises capacity question", (await body()).includes("Capacity overruns") && (await body()).includes("desired_count = 12"));
const before = (await state()).evaluations.length;
await clickText("button", "3. Save as evaluation plan"); await page.waitForFunction(() => location.search.includes("ev="));
ok("evaluation saved", (await state()).evaluations.length === before + 1);
const evId = new URL(page.url()).searchParams.get("ev");
await page.waitForSelector("#ev-status"); const r0 = (await state()).evaluations.find((e) => e.id === evId);
const boxes = await page.$$("fieldset input[type=checkbox]"); await boxes[0].click(); await boxes[1].click(); await boxes[boxes.length - 1].click(); await sleep(600);
const r1 = (await state()).evaluations.find((e) => e.id === evId);
ok("criteria + readiness toggles persist", r1.criteria.filter((c) => c.met).length === 2 && r1.readiness.pricingShared === true);
ok("readiness shown", (await body()).includes("ready 37%") || /ready \d+%/.test(await body()));
await page.select("#ev-status", "running"); await sleep(400); ok("evaluation status persists", (await state()).evaluations.find((e) => e.id === evId).status === "running");
await clear("#imp-deploysPerWeek"); await page.type("#imp-deploysPerWeek", "50"); await sleep(500);
ok("impact recalculates", (await state()).evaluations.find((e) => e.id === evId).impact.deploysPerWeek === 50 && (await body()).includes("78"));
ok("report preview + download link", (await body()).includes("# Evaluation plan") && !!(await page.$('a[download^="evaluation-"]'))); await shot("d_eval_detail");
await go(`/evaluations?ev=${evId}`); ok("evaluation deep link survives reload", (await body()).includes("Customer-facing report"));
await go("/evaluations?repo=fleetdm%2Ffleet&account=fleetdm-fleet"); await page.waitForFunction(() => document.body.innerText.includes("#58921"), { timeout: 8000 }).catch(() => {}); ok("account → evaluation deep link auto-inspects", (await body()).includes("#58921"));
// live mode: sandbox blocks api.github.com, so this exercises real error recovery
await page.click('#nav input[role="switch"]'); await sleep(100);
await clear("#repo"); await page.type("#repo", "fleetdm/fleet"); await clickText("button", "Inspect"); await page.waitForFunction(() => /Showing the recorded snapshot instead|GitHub API, live/.test(document.body.innerText), { timeout: 20000 });
const liveBody = await body(); ok("live mode: failure falls back to snapshot with a notice (or live succeeds)", /Showing the recorded snapshot instead|GitHub API, live/.test(liveBody), liveBody.match(/(GitHub answered \d+|Could not reach GitHub[^.]*|rate limit[^.]*)/i)?.[0] ?? "live ok");
await clear("#repo"); await page.type("#repo", "someone/unknown-repo-xyz"); await clickText("button", "Inspect"); await page.waitForFunction(() => document.body.innerText.includes("Could not inspect"), { timeout: 20000 }); ok("live mode: unknown repo without snapshot shows error", true);
await page.click('#nav input[role="switch"]');

// outreach
await go("/outreach?account=fleetdm-fleet");
ok("outreach empty state", (await body()).includes("No draft yet"));
const kinds = await page.$$eval("#o-kind option", (o) => o.map((x) => x.value)); ok("7 message types", kinds.length === 7);
for (const k of kinds) { await page.select("#o-kind", k); await clickText("button", "Generate from evidence"); await page.waitForSelector("#o-body"); const v = await page.$eval("#o-body", (e) => e.value); if (!(v.includes("fleet") && v.length > 150)) ok(`outreach ${k} cites account`, false, v.slice(0, 80)); }
ok("all 7 message types generate with account evidence", true);
await page.select("#o-kind", "platform_email"); await clickText("button", "Generate from evidence"); await page.waitForSelector("#o-body"); await sleep(200);
ok("send button disabled", await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.innerText.includes("Send (disabled)")).disabled));
ok("no send endpoint", (await fetch(BASE + "/api/send", { method: "POST" })).status === 404 && (await fetch(BASE + "/api/outreach/send", { method: "POST" })).status === 404);
await page.focus("#o-body"); await page.keyboard.type("QA EDIT "); await clickText("button", "Request approval"); await sleep(600);
let dr = (await state()).drafts[0]; ok("draft saved pending approval with edit", dr && dr.status === "pending_approval" && dr.body.includes("QA EDIT")); await shot("d_outreach");
await go("/"); ok("command center surfaces pending approval", (await body()).includes("waiting for approval"));
await go("/outreach"); await clickText("button", "Approve"); await sleep(500); ok("approve persists; still unsent", (await state()).drafts[0].status === "approved" && (await body()).includes("Approved, not sent"));
await clickText("button", "Delete"); await sleep(400); ok("draft delete persists", (await state()).drafts.length === 0);

// customers
await go("/customers");
ok("customers listed, all simulated", (await page.$$("tbody tr")).length === 4);
await clickText("tbody button", "Sample account 07"); await sleep(300);
const cb = await page.$$("fieldset input[type=checkbox]"); await cb[2].click(); await sleep(500);
ok("onboarding toggle persists", (await state()).customers.find((c) => c.id === "sim-7").onboarding["First review recorded on a pull request"] === true);
await page.type('input[aria-label="Feedback"]', "QA: wants Azure DevOps support"); await clickText("button", "Log"); await sleep(500);
ok("feedback persists", (await state()).customers.find((c) => c.id === "sim-7").feedback[0].text.includes("Azure DevOps"));
await go("/brief"); ok("feedback reaches founder brief", (await body()).includes("Azure DevOps"));
await clickText("button", "Daily"); await sleep(150); ok("daily brief view", (await body()).includes("What needs you today?")); await shot("d_brief_daily");
await clickText("button", "Weekly"); await sleep(150); { const wb = await body(); ok("weekly brief answers six questions", ["What did we learn about the market?", "Which accounts should we prioritise?", "Where is the pipeline blocked?", "What objections are customers raising?", "What product changes could accelerate revenue?", "What should we do next?"].every((q) => wb.includes(q))); }

// plan
await go("/plan");
ok("15 milestones in 4 phases", (await page.$$('select[id^="st-"]')).length === 15 && (await page.$$('section[id^="phase-"]')).length === 4);
await page.select("#st-m1", "done"); await clear("#cur-m7"); await page.type("#cur-m7", "6"); await sleep(600);
const ms = (await state()).milestones; ok("milestone status + progress persist", ms.find((m) => m.id === "m1").status === "done" && ms.find((m) => m.id === "m7").current === 6);
await go("/plan"); ok("plan survives reload; dependency turns done", (await body()).includes("1 of 15 milestones done") && (await body()).includes("Master the product (done)"));

// mobile
await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
for (const r of ROUTES) { await go(r); const name = r === "/" ? "home" : r.slice(1).replace(/\//g, "_"); await shot(`m_${name}`); const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(`mobile ${r} no horizontal page overflow`, over <= 0, `overflow ${over}`); }
await go("/"); ok("mobile nav hidden by default", await page.$eval("#nav", (e) => getComputedStyle(e).display === "none"));
await clickText("button", "Menu"); await sleep(100); ok("mobile menu opens", await page.$eval("#nav", (e) => getComputedStyle(e).display !== "none")); await shot("m_menu");
await page.click('#nav nav a[href="/pipeline"]'); await page.waitForFunction(() => location.pathname === "/pipeline"); await sleep(200); ok("mobile menu navigates and closes", await page.$eval("#nav", (e) => getComputedStyle(e).display === "none"));
await page.tap('button[aria-label="Open Sample account 04"]'); await page.waitForSelector('[role="dialog"]'); await sleep(300); await page.select("#d-stage", "commercial_negotiation"); await sleep(500); ok("mobile: move deal via stage select", (await state()).deals.find((d) => d.id === "sim-4").stage === "commercial_negotiation"); await shot("m_drawer");

// reset
await page.setViewport({ width: 1440, height: 900 }); await go("/"); await clickText("button", "Reset workspace"); await sleep(800);
const fresh = await state(); ok("reset restores seed", fresh.drafts.length === 0 && fresh.deals.find((d) => d.id === "sim-2").stage === "discovery" && fresh.milestones.find((m) => m.id === "m1").status === "not_started");

const unexpected = errors.filter((e) => !(/status of (400|404)/.test(e) && /\/(evaluations|nope|accounts\/does-not-exist)/.test(e)));
ok("no unexpected console or page errors (deliberate 400/404 probes excluded)", unexpected.length === 0, unexpected.slice(0, 5).join(" | "));
await browser.close();
const fail = results.filter((r) => !r.pass);
console.log(`\n${results.length - fail.length}/${results.length} passed`);
import("node:fs").then((fs) => fs.writeFileSync("./qa-results.json", JSON.stringify({ results, errors }, null, 1)));
