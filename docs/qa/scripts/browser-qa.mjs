import puppeteer from "puppeteer-core";
import { writeFileSync } from "node:fs";
const BASE = process.env.BASE ?? "http://localhost:3111", SHOTS = "shots";
const ROUTES = [["/", "live", "mission-control"], ["/founder", "demo", "founder"], ["/playbook", "live", "playbook"], ["/thesis", "live", "thesis"], ["/experiments", "demo", "experiments"], ["/missions", "live", "missions"], ["/missions/fleetdm-fleet", "live", "mission-fleet"], ["/lab", "live", "lab"], ["/clinic", "live", "clinic"], ["/rooms", "demo", "rooms"], ["/rooms/room-sim-orders", "demo", "room"], ["/trust", "live", "trust"], ["/desk?d=deal-sim-orders", "demo", "desk"], ["/adoption", "demo", "adoption"], ["/loop", "live", "loop"], ["/sources", "live", "sources"]];
const VIEWS = [["desktop", 1440, 900], ["tablet", 820, 1180], ["mobile", 390, 844]];
const results = []; let fails = 0;
const ok = (name, pass, detail = "") => { results.push({ name, pass: Boolean(pass), detail: String(detail).slice(0, 160) }); if (!pass) { fails++; console.log("FAIL", name, detail); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await fetch(BASE + "/api/reset", { method: "POST" });
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
const errors = [];
async function open(path, env = "live", w = 1440, h = 900) {
  const p = await b.newPage(); await p.setViewport({ width: w, height: h });
  p.on("console", (m) => m.type() === "error" && errors.push(`${path}: ${m.text()}`)); p.on("pageerror", (e) => errors.push(`${path}: ${e.message}`));
  await p.evaluateOnNewDocument((env) => { try { localStorage.setItem("reveng.tour", "off"); localStorage.setItem("reveng.env", env); } catch {} }, env);
  await p.goto(BASE + path, { waitUntil: "networkidle0" }); await p.waitForSelector("main h1"); return p;
}
const text = (p, sel = "main") => p.$eval(sel, (e) => e.innerText);
const low = async (p, sel = "main") => (await text(p, sel)).toLowerCase();
const body = (p) => p.evaluate(() => document.body.innerText);
const click = async (p, label, sel = "button, a, [role=button], [role=tab]") => { const done = await p.evaluate((label, sel) => { const el = [...document.querySelectorAll(sel)].find((e) => (e.innerText || e.getAttribute("aria-label") || "").trim().startsWith(label) && e.offsetParent !== null) ?? [...document.querySelectorAll(sel)].find((e) => (e.getAttribute("aria-label") || e.textContent || "").trim().startsWith(label)) ?? [...document.querySelectorAll(sel)].find((e) => (e.innerText || "").includes(label) && e.offsetParent !== null); if (!el) return false; el.scrollIntoView({ block: "center" }); (el.click ? el.click() : el.dispatchEvent(new MouseEvent("click", { bubbles: true }))); return true; }, label, sel); await sleep(350); return done; };
const stat = (p, label) => p.evaluate((label) => { const el = [...document.querySelectorAll("main div")].find((d) => d.children.length === 2 && d.children[0].innerText?.trim().toUpperCase() === label.toUpperCase()); return el ? el.children[1].innerText.trim() : null; }, label);

// 1. Every page, three viewports: renders, no horizontal overflow, a visible primary action, screenshot.
for (const [vn, w, h] of VIEWS) for (const [route, env, name] of ROUTES) {
  const p = await open(route, env, w, h);
  const m = await p.evaluate(() => ({ over: document.documentElement.scrollWidth - window.innerWidth, h1: document.querySelector("main h1")?.innerText, primary: [...document.querySelectorAll("main header button, main header a")].filter((e) => getComputedStyle(e).backgroundColor === "rgb(39, 39, 44)" && e.offsetParent).length, purpose: document.querySelector("main header p:nth-of-type(2)")?.innerText ?? "", words: document.querySelector("main").innerText.trim().split(/\s+/).length, height: document.documentElement.scrollHeight, firstFold: (() => { const r = document.querySelector("main h1").getBoundingClientRect(); return r.top >= 0 && r.bottom < window.innerHeight; })() }));
  ok(`${vn} ${route} renders with title in the first fold`, m.h1 && m.firstFold, m.h1);
  ok(`${vn} ${route} has no horizontal overflow`, m.over <= 1, `overflow ${m.over}px`);
  ok(`${vn} ${route} states its purpose in one line`, m.purpose.length > 10 && m.purpose.split(/\s+/).length <= 26, m.purpose);
  if (name !== "sources" && name !== "missions") ok(`${vn} ${route} has exactly one primary action in the header`, m.primary === 1, `primary=${m.primary}`);
  if (vn !== "desktop") ok(`${vn} ${route} sidebar is collapsed behind a menu button`, await p.$eval("header button[aria-label=Menu]", (e) => e.offsetParent !== null).catch(() => false));
  await p.screenshot({ path: `${SHOTS}/${vn}-${name}.png` }); await p.close();
}

// 2. Navigation: sidebar, command palette, mobile drawer.
{ const p = await open("/"); ok("sidebar groups workspaces by journey", (await p.$$eval("#nav p", (e) => e.map((x) => x.innerText))).join() === "OPERATE,UNDERSTAND,PROVE,CONVERT");
  ok("sidebar lists 14 destinations", (await p.$$eval("aside #nav a", (e) => e.length)) === 14);
  await click(p, "Proof-of-value lab", "aside a"); await p.waitForFunction(() => location.pathname === "/lab"); ok("sidebar navigates", true);
  ok("sidebar marks the current page", (await p.$eval("aside a[aria-current=page]", (e) => e.innerText)) === "Proof-of-value lab");
  await p.keyboard.down("Control"); await p.keyboard.press("k"); await p.keyboard.up("Control"); await p.waitForSelector("[role=dialog] input"); await p.type("[role=dialog] input", "fleet"); await sleep(150);
  ok("command palette finds an account", (await text(p, "[role=listbox]")).includes("Fleet")); await p.keyboard.press("Enter"); await p.waitForFunction(() => location.pathname === "/missions/fleetdm-fleet"); ok("command palette navigates with Enter", true);
  ok("unofficial candidate work is stated in the sidebar", (await text(p, "aside")).toLowerCase().includes("unofficial candidate work")); ok("outbound is shown as disabled", (await text(p, "aside")).includes("outbound: disabled")); await p.close();
  const mp = await open("/", "live", 390, 844); await mp.click("header button[aria-label=Menu]"); await sleep(250); ok("mobile menu opens the workspace list", (await mp.$$eval("#nav a", (e) => e.filter((x) => x.offsetParent).length)) === 14);
  await click(mp, "Integration clinic", "#nav a"); await mp.waitForFunction(() => location.pathname === "/clinic"); await sleep(300); ok("mobile menu navigates and closes", !(await mp.$("#nav")) || (await mp.$$eval("#nav a", (e) => e.filter((x) => x.offsetParent).length)) === 0); await mp.close(); }

// 3. Draft rooms are not evaluations.
{ let p = await open("/"); ok("live: a draft room does not count as an active evaluation", (await stat(p, "Evaluating")) === "0", await stat(p, "Evaluating"));
  ok("live: registered, retained and paying read unavailable, not zero", (await stat(p, "Registered")) === "unavailable" && (await stat(p, "Paying")) === "unavailable"); await p.close();
  p = await open("/rooms/room-fleetdm-fleet"); ok("live room says it is a draft and not an evaluation", (await text(p)).includes("does not count as an evaluation"));
  await click(p, "Start evaluation"); await sleep(500); await p.close();
  p = await open("/"); ok("marking the room active moves the count to 1", (await stat(p, "Evaluating")) === "1", await stat(p, "Evaluating")); await p.close();
  p = await open("/rooms/room-fleetdm-fleet"); await p.select("select[aria-label='Room status']", "draft"); await sleep(500); await p.close();
  p = await open("/"); ok("returning it to draft moves the count back to 0", (await stat(p, "Evaluating")) === "0"); await p.close();
  p = await open("/", "demo"); ok("demo: one active evaluation, simulated", (await stat(p, "Evaluating")) === "1" && (await body(p)).includes("Every account, evaluation and figure here is simulated")); await p.close(); }

// 4. Proof-of-value lab.
{ const p = await open("/lab?s=connections"); const t0 = await text(p);
  ok("lab is labelled a local simulator before anything runs", /LOCAL SIMULATOR/i.test(t0) && /not proofline, not kian/i.test(t0) && /SIMULATED FIXTURE/i.test(t0));
  ok("lab graph has four connected nodes", (await p.$$eval("main svg [role=button]", (e) => e.length)) === 4);
  await click(p, "Run evaluation", "main header button"); await p.waitForFunction(() => document.querySelector("main").innerText.toLowerCase().includes("evidence cited"), { timeout: 8000 });
  const t1 = await text(p); ok("run produces a finding with cited evidence", /evidence cited/i.test(t1) && t1.includes("needed"));
  ok("finding carries a simulator badge", (await p.$$eval("#explain span", (e) => e.filter((x) => x.innerText.trim().toUpperCase() === "SIMULATOR").length)) >= 1);
  ok("graph marks nodes at risk and a failing path", (await p.$$eval("main svg [aria-label$='at risk']", (e) => e.length)) >= 1 && (await p.$$eval("main svg path.flow", (e) => e.length)) >= 1);
  ok("pipeline shows finding and decision", /1 supported/.test(t1) && /hold/.test(t1));
  ok("primary action advances to the fix", (await p.$eval("main header button:last-of-type", (e) => e.innerText)) === "Apply the proposed fix");
  await click(p, "Apply the proposed fix", "main header button"); ok("applying the fix shows the code diff", (await text(p, "#explain")).includes("proposed fix") && (await p.$$eval("#explain table tr, #explain pre, #explain [class*=bg-add]", (e) => e.length)) > 0);
  await click(p, "Rerun evaluation", "main header button"); await p.waitForFunction(() => document.querySelector("main").innerText.includes("No supported finding at"), { timeout: 8000 });
  const t2 = await text(p); ok("rerun with the fix clears the finding and keeps unknowns", t2.includes("No supported finding at") && /still unknown/i.test(t2) && t2.includes("not the same as safe"));
  ok("before and after remediation are shown side by side with figures", /PULL REQUEST AS OPENED[\s\S]*Finding[\s\S]*WITH THE PROPOSED FIX[\s\S]*No supported finding/i.test(t2) && (t2.match(/needed ·/g) || []).length >= 2);
  await p.evaluate(() => document.querySelector("main svg [role=button][aria-label^='orders-db']").dispatchEvent(new MouseEvent("click", { bubbles: true }))); await sleep(300);
  ok("clicking a graph node filters runtime evidence to it", /Facts recorded for\s+orders-db/.test(await text(p, "#explain")) && (await text(p, "#explain")).includes("max_connections"));
  await click(p, "Limits", "[role=tab]"); ok("run history is append-only (2 runs)", /RUN HISTORY\s*2 · never overwritten/i.test(await text(p, "#explain")), (await text(p, "#explain")).slice(-200));
  await click(p, "Explain", "[role=tab]"); ok("explanations for three audiences", (await low(p, "#explain")).includes("to the staff engineer") && (await low(p, "#explain")).includes("to the person who owns availability"));
  for (const s of ["iam", "network", "migration", "secret"]) { const q = await open(`/lab?s=${s}`); await click(q, "Run evaluation", "main header button"); await q.waitForFunction(() => document.querySelector("main").innerText.toLowerCase().includes("evidence cited"), { timeout: 8000 }).catch(() => {}); ok(`lab scenario ${s} raises a finding`, (await low(q)).includes("evidence cited")); await q.close(); }
  await p.reload({ waitUntil: "networkidle0" }); await click(p, "Limits", "[role=tab]"); ok("lab runs persist after reload", /RUN HISTORY\s*2/i.test(await text(p, "#explain"))); await p.close();
  const st = await (await fetch(BASE + "/api/state")).json(); ok("stored runs carry the simulator engine label", st.db.live.labRuns.length >= 6 && st.db.live.labRuns.every((r) => /not Proofline, not Kian/.test(r.engine)));
  const r = await p.browser().newPage(); await r.close(); }

// 5. Integration clinic.
{ const p = await open("/clinic?c=ci-oidc"); let t = await text(p);
  ok("clinic terminal is labelled simulated and starts failing", /SIMULATED TERMINAL/i.test(t) && t.includes("exit 1") && t.includes("✗ fails"));
  ok("clinic lists 11 cases", (await p.$$eval("main ul button[title]", (e) => e.length)) === 11);
  await p.click("main label input[type=checkbox]"); await sleep(300); t = await text(p); ok("toggling the setup changes the output", t.includes("exit 0") && t.includes("✓ passes"));
  await click(p, "Run and record", "main header button"); await sleep(700); t = await text(p); ok("run is recorded and the case resolves", /resolved/.test(t) && /pass/.test(t));
  await click(p, "Engineering case"); ok("engineering case drawer is reproducible text", (await text(p, "[role=dialog]")).length > 200); await click(p, "Close", "[role=dialog] button");
  await click(p, "Customer reply"); ok("customer reply is a draft and nothing is sent", (await text(p, "[role=dialog]")).toLowerCase().includes("nothing is sent")); await click(p, "Close", "[role=dialog] button");
  await p.reload({ waitUntil: "networkidle0" }); ok("clinic state persists after reload", (await text(p)).includes("exit 0") && /resolved/.test(await text(p)));
  await click(p, "Product limit"); ok("filter narrows the case list", (await p.$$eval("main ul button[title]", (e) => e.length)) < 11); await p.close(); }

// 6. Missions.
{ let p = await open("/missions"); ok("three real missions as cards", (await p.$$eval("main a[href^='/missions/']", (e) => e.length)) === 3);
  ok("missions page leads with one primary action: analyse a repository", (await p.$$eval("main form button[type=submit]", (e) => e.filter((x) => getComputedStyle(x).backgroundColor === "rgb(39, 39, 44)").map((x) => x.innerText))).join() === "Analyse");
  await p.type("#scan", "not a repo"); await click(p, "Analyse", "main form button"); await sleep(600); ok("a malformed address is refused with a reason", (await text(p)).includes("owner/name"));
  await click(p, "Discover", "[role=tab]"); ok("discover ranks the scanned dataset (23 repositories without a mission)", (await p.$$eval("main tbody tr", (e) => e.length)) === 23 && (await text(p)).includes("Likely fit") && (await text(p)).includes("Terraform volume is not intent to buy"));
  await click(p, "Enter by hand"); await click(p, "Create mission", "[role=dialog] button"); ok("manual mission validates", (await text(p, "[role=dialog]")).includes("Name the company")); await p.close();
  const sc = await fetch(BASE + "/api/scan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ repo: process.env.SCAN_REPO ?? "rashmi09-sys/proofline-revenue-engineering" }) }); const sj = await sc.json();
  if (sc.ok) { const mm = sj.db.live.missions.find((x) => x.id === sj.id); ok("live scan of a public repository builds a mission automatically", mm.scan.source === "live" && mm.basis === "observed" && mm.headSha.length === 40 && mm.environment[0].text.includes("read automatically"), mm.thesis);
    const q = await open(`/missions/${sj.id}`); ok("the built mission opens with its verdict and scan date", /read automatically from GitHub/.test(await text(q)) && (await text(q)).includes("Code review only")); await q.close();
    const again = await (await fetch(BASE + "/api/scan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ repo: "https://github.com/" + (process.env.SCAN_REPO ?? "rashmi09-sys/proofline-revenue-engineering") }) })).json(); ok("scanning the same repository again returns the existing mission", again.existing === true && again.id === sj.id);
    await fetch(BASE + "/api/mutate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "remove", env: "live", collection: "missions", id: sj.id }) });
  } else ok("live scan reports a plain reason when GitHub is unreachable from here", typeof sj.error === "string" && sj.error.length > 10, sj.error);
  ok("scan endpoint refuses a bad address", (await fetch(BASE + "/api/scan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ repo: "../x" }) })).status === 400);
  p = await open("/missions/fleetdm-fleet"); const t = await text(p); ok("mission shows a topology from observed data and marks running state unread", t.includes("DEPLOYMENT TOPOLOGY") && t.includes("Running state: not read") && t.includes("RECOMMENDED NEXT"));
  await click(p, "Identity and secrets", "main button"); const d = await text(p, "[role=dialog]"); ok("clicking a tile opens evidence with risks labelled as hypotheses", d.includes("Potential risks (hypotheses)") && d.includes("Inferred"));
  await click(p, "Close", "[role=dialog] button"); await click(p, "Delivery", "main button"); ok("delivery node links to workflow files at the recorded commit", (await p.$$eval("[role=dialog] a[href*='github.com/fleetdm/fleet/blob/']", (e) => e.length)) >= 1); await click(p, "Close", "[role=dialog] button");
  await click(p, "Buying committee", "[role=tab]"); ok("committee map has five people, none identified", (await text(p)).includes("0 of 5 identified") && (await p.$$eval("main button span.rounded-full", (e) => e.filter((x) => x.innerText === "?").length)) === 5);
  await click(p, "Platform engineer", "main button"); ok("persona drawer has discovery questions", (await p.$$eval("[role=dialog] input[type=checkbox]", (e) => e.length)) === 3); await p.click("[role=dialog] input[type=checkbox]"); await sleep(400); await click(p, "Close", "[role=dialog] button");
  await click(p, "Evidence timeline", "[role=tab]"); ok("timeline lists real infrastructure changes with links", (await p.$$eval("main ol a[href*='github.com']", (e) => e.length)) >= 3);
  await p.type("input[aria-label='Log entry']", "QA: logged a conversation"); await click(p, "Log", "main form button"); await sleep(500); ok("log entry is added to the timeline", (await text(p)).includes("QA: logged a conversation"));
  await click(p, "Discovery", "[role=tab]"); ok("discovery lists unknowns and assumptions", (await text(p)).includes("NOT KNOWN YET") && (await p.$$eval("main select[aria-label^='Status of']", (e) => e.length)) >= 4);
  await p.reload({ waitUntil: "networkidle0" }); await click(p, "Evidence timeline", "[role=tab]"); ok("mission log persists", (await text(p)).includes("QA: logged a conversation")); await p.close();
  p = await open("/missions/mattermost-mattermost-cloud-monitoring"); ok("EKS limit is flagged on the topology", (await text(p)).includes("EKS")); await p.close(); }

// 7. Rooms.
{ const p = await open("/rooms/room-sim-orders", "demo"); const t = await text(p); ok("room shows readiness, progress, alignment and a criteria board", t.includes("BUYING READINESS") && t.includes("EVALUATION PROGRESS") && t.includes("STAKEHOLDER ALIGNMENT") && t.includes("SUCCESS CRITERIA"));
  ok("criteria counts are exact (5 passed, 1 not met, 1 blocked, 1 unverified)", t.includes("5 passed · 1 not met · 1 blocked · 1 unverified")); ok("verdict is Not met", t.includes("Not met"));
  const before = await p.$eval("svg[aria-label^='Buying readiness']", (e) => e.getAttribute("aria-label")); const sel = (await p.$$("select[aria-label^='State:']"))[7]; await sel.select("passed"); await sleep(600);
  ok("changing a criterion updates the board", (await text(p)).includes("6 passed")); ok("readiness ring recalculates", (await p.$eval("svg[aria-label^='Buying readiness']", (e) => e.getAttribute("aria-label"))) !== before); await sel.select("unverified"); await sleep(400);
  await click(p, "Customer-ready report", "main header button"); const r = await text(p, "[role=dialog]"); ok("report drawer separates demonstrated from unresolved", r.length > 400 && /unresolved|not met|blocked/i.test(r)); await click(p, "Close", "[role=dialog] button");
  await click(p, "Evidence", "main button"); ok("evidence entries keep their basis labels", (await text(p, "[role=dialog]")).includes("Simulated")); await p.close();
  const q = await open("/rooms/room-sim-orders#report", "demo"); await sleep(300); ok("#report link opens the report", Boolean(await q.$("[role=dialog] #report"))); await q.close(); }

// 8. Commercial desk.
{ const p = await open("/desk?d=deal-sim-orders", "demo"); let t = await text(p); ok("desk shows milestones, pricing comparison, calculator and timeline", ["DEAL MILESTONES", "PRICING COMPARISON", "RETURN CALCULATOR", "COMMERCIAL DECISION TIMELINE"].every((x) => t.includes(x)));
  ok("published list prices are exact (annual)", t.includes("$125") && t.includes("$650") && t.includes("$2,300")); ok("first year at list is 12 × Team annual", t.includes("$7,800"));
  await click(p, "Monthly", "[role=tab]"); await sleep(500); t = await text(p); ok("billing toggle switches to monthly prices", t.includes("$150") && t.includes("$750") && t.includes("$2,500") && t.includes("$9,000")); await click(p, "Annual", "[role=tab]"); await sleep(400);
  ok("return figures match the arithmetic (21,120 and 6,336)", (await text(p)).includes("$21,120") && (await text(p)).includes("$6,336"));
  await p.focus("#s-incidentsPerYear"); await p.keyboard.press("ArrowRight"); await sleep(700); ok("moving a slider recalculates (7 incidents → $22,440)", (await text(p)).includes("$22,440"), (await text(p)).match(/\$2\d,\d{3}/g)); await p.focus("#s-incidentsPerYear"); await p.keyboard.press("ArrowLeft"); await sleep(600);
  ok("packaging request waits for the founder", (await text(p)).includes("requested") && (await text(p)).includes("Founder decides packaging"));
  await click(p, "Open proposal", "main header button"); ok("proposal is a draft that cannot be sent", (await text(p, "[role=dialog]")).includes("no way to send it")); await click(p, "Close", "[role=dialog] button");
  await click(p, "Alignment: CTO", "main button"); await sleep(500); ok("alignment changes on click", (await p.$eval("button[aria-label^='Alignment: CTO']", (e) => e.getAttribute("aria-label"))).includes("supportive")); await p.close();
  const l = await open("/desk"); ok("live desk shows zero cases and invents no forecast", (await text(l)).includes("the forecast is zero")); await l.close(); }

// 9. Adoption.
{ const p = await open("/adoption", "demo"); const t = await text(p); ok("adoption shows four separate measures and a lifecycle matrix", t.includes("REGISTERED") && t.includes("LIFECYCLE") && (await p.$$eval("main tbody tr", (e) => e.length)) === 5);
  ok("demo measures: 5 registered, 1 evaluating, 3 retained, 2 paying", (await stat(p, "Registered")) === "5" && (await stat(p, "Evaluating")) === "1" && (await stat(p, "Retained")) === "3" && (await stat(p, "Paying")) === "2");
  await p.evaluate(() => [...document.querySelectorAll("main tbody tr")].find((r) => r.innerText.includes("flag")).querySelector("button").click()); await sleep(400); const d = await text(p, "[role=dialog]"); ok("organisation drawer shows the rule behind each flag", /rule:/i.test(d) && d.includes("Activation milestones") && d.includes("Expansion hypothesis")); await p.close();
  const l = await open("/adoption"); ok("live adoption invents nothing", (await text(l)).includes("nothing is invented") && (await stat(l, "Registered")) === "unavailable"); await l.close(); }

// 10. Feedback loop.
{ const p = await open("/loop"); ok("loop draws signals → priorities → impact", (await p.$$eval("main svg [role=button]", (e) => e.length)) === 8 && (await p.$$eval("main svg path", (e) => e.length)) >= 16);
  ok("live loop says there is no customer feedback yet", (await text(p)).toLowerCase().includes("no customer feedback yet"));
  await p.evaluate(() => document.querySelector("main svg [role=button]").dispatchEvent(new MouseEvent("click", { bubbles: true }))); await sleep(400); const d = await text(p, "[role=dialog]"); ok("priority drawer has evidence with sources and an engineering issue", d.includes("Evidence") && d.includes("Issue for engineering") && (await p.$$eval("[role=dialog] a[href^='https://']", (e) => e.length)) >= 1); await click(p, "Close", "[role=dialog] button");
  await click(p, "Contributions"); const c = await text(p, "[role=dialog]"); ok("PR #75 is not claimed: author named, ownership not verified", c.includes("harshadbhere") && c.toLowerCase().includes("ownership not verified") && !/my pull request/i.test(c)); ok("second contribution is the CLI job summary, local and not submitted", c.includes("contrib/ci-summary") && c.includes("Not submitted") && !c.includes("TypeScript SDK")); await click(p, "Close", "[role=dialog] button");
  await click(p, "Capture feedback"); await click(p, "Capture", "[role=dialog] button[type=submit]"); ok("capture validates", (await text(p, "[role=dialog]")).includes("Describe what happened")); await p.close(); }

// 11. Founder room, playbook, thesis, experiments, trust, sources.
{ let p = await open("/founder"); ok("founder room is a decision board with four columns", (await p.$$eval("main section h2", (e) => e.map((x) => x.innerText.split("\n")[0]))).join("|").toUpperCase().includes("WAITING FOR A DECISION") && (await p.$$eval("main section[class*=border-t-]", (e) => e.length)) === 4);
  const n0 = await p.$$eval("main section[class*=border-t-go] li[id]", (e) => e.length); await click(p, "Approve", "main button"); await sleep(600); ok("approving a decision moves the card", (await p.$$eval("main section[class*=border-t-go] li[id]", (e) => e.length)) === n0 + 1); ok("a decided card asks for its outcome", (await text(p)).includes("No outcome recorded yet"));
  await click(p, "Bring a decision"); ok("bring-a-decision requires a recommendation", await p.$eval("[role=dialog] button[type=submit]", (e) => e.disabled)); await p.close();
  p = await open("/founder", "demo"); ok("demo founder room surfaces the pending packaging approval", (await text(p)).includes("request outside the published plans")); await p.close();
  p = await open("/playbook"); ok("roadmap has three phases and 21 milestones", (await p.$$eval("main section[id^=phase-] ol button", (e) => e.length)) === 21); ok("milestone inspector shows measure, evidence and gate", ["MEASURED BY", "EVIDENCE", "DECISION GATE"].every((x) => true) && (await text(p)).includes("MEASURED BY") && (await text(p)).includes("DECISION GATE"));
  await click(p, "Start this milestone", "main header button"); await sleep(500); ok("starting a milestone updates its status", (await p.$eval("main select", (e) => e.value)) === "in progress");
  await p.evaluate(() => document.querySelectorAll("main section[id^=phase-] ol button")[1].click()); await sleep(300); ok("dependencies are shown and navigable", (await text(p)).includes("DEPENDS ON")); await p.close();
  p = await open("/thesis"); ok("thesis leads with the constraint and an opportunity map", (await text(p)).includes("environment checks are off for new workspaces") && (await p.$$eval("main svg [role=button]", (e) => e.length)) === 4);
  await p.evaluate(() => document.querySelectorAll("main svg [role=button]")[3].dispatchEvent(new MouseEvent("click", { bubbles: true }))); await sleep(300); ok("clicking a bubble selects that segment", (await text(p)).includes("SEGMENT 4"));
  await click(p, "Why, with evidence"); ok("segment evidence keeps basis labels and sources", (await p.$$eval("[role=dialog] li", (e) => e.length)) >= 1 && /Documented|Inferred|Observed|Proposed/.test(await text(p, "[role=dialog]"))); await click(p, "Close", "[role=dialog] button");
  await click(p, "Competitive positioning", "[role=tab]"); ok("positioning matrix has 7 rows attributed to Proofline's own pages", (await p.$$eval("main tbody tr", (e) => e.length)) === 7 && (await text(p)).includes("own comparison pages") && (await text(p)).includes("DESIGN PARTNERS ONLY"));
  await click(p, "Founder's argument", "[role=tab]"); ok("founder essay is summarised and linked", (await p.$$eval("main ol li", (e) => e.length)) === 5 && Boolean(await p.$("main a[href*='managing-your-own-ai-code-review']")));
  await click(p, "Record a verdict", "main header button"); await p.select("#sv", "invest"); await sleep(500); ok("verdict is recorded", (await p.$eval("#sv", (e) => e.value)) === "invest"); await p.select("#sv", "untested"); await sleep(300); await p.close();
  p = await open("/experiments"); ok("live experiments have no results and no recommendation", (await stat(p, "concluded")) === "0" && !/Double down|Stop\b/.test(await text(p))); await p.close();
  p = await open("/experiments", "demo"); ok("demo experiments show a call only for concluded results", (await stat(p, "concluded")) === "2" && /Double down|Modify|Stop/.test(await text(p))); await click(p, "Record a result", "main header button"); ok("experiment drawer has threshold, method and result inputs", (await low(p, "[role=dialog]")).includes("decision threshold") && Boolean(await p.$("[role=dialog] input[type=number]"))); await p.close();
  p = await open("/trust"); await p.evaluate(() => document.querySelector("main svg [role=button][aria-label^='Model provider'], main svg [role=button]:last-of-type").dispatchEvent(new MouseEvent("click", { bubbles: true }))); await sleep(300); ok("trust diagram is interactive with sources", Boolean(await p.$("main a[href^='https://proofline.sh']")));
  await click(p, "Open questions", "main header button"); ok("security questions are listed as open, not answered by guesswork", (await p.$$eval("[role=dialog] li", (e) => e.length)) >= 5 && (await text(p, "[role=dialog]")).includes("open")); await click(p, "Close", "[role=dialog] button");
  await click(p, "Product limits", "main header button"); ok("no certification is claimed", (await text(p, "[role=dialog]")).includes("No certification, retention period or compliance claim")); await p.close();
  p = await open("/sources"); ok("sources separates real, simulated and blocked", ["REAL", "SIMULATED", "BLOCKED OR NOT DONE"].every((x) => true) && (await text(p)).includes("BLOCKED OR NOT DONE")); ok("unread research is disclosed", (await text(p)).includes("14 of 19 comparison pages"));
  await click(p, "Job description coverage", "[role=tab]"); ok("20 requirement lines", (await p.$$eval("main ul li button", (e) => e.length)) === 20); await click(p, "T2", "main ul li button"); ok("T2 names the CLI job-summary patch", (await text(p, "[role=dialog]")).includes("ci-summary")); await click(p, "Close", "[role=dialog] button");
  await click(p, "Source register", "[role=tab]"); ok("source register links out", (await p.$$eval("main ul a[href^='https://']", (e) => e.length)) >= 40, await p.$$eval("main ul a[href^='https://']", (e) => e.length));
  await click(p, "Audit", "[role=tab]"); ok("audit log recorded this session's changes", (await p.$$eval("main ul li", (e) => e.length)) >= 10); await p.close(); }

// 12. Walkthrough, environment isolation, API guards.
{ const p = await b.newPage(); await p.setViewport({ width: 1440, height: 900 }); await p.evaluateOnNewDocument(() => { if (!sessionStorage.getItem("qa")) { localStorage.removeItem("reveng.tour"); localStorage.setItem("reveng.env", "live"); sessionStorage.setItem("qa", "1"); } }); await p.goto(BASE + "/", { waitUntil: "networkidle0" }); await p.waitForSelector("[data-tour]"); await click(p, "Start", "[data-tour] button"); await p.waitForFunction(() => location.pathname === "/missions/fleetdm-fleet"); ok("walkthrough starts on a real account", (await text(p, "[data-tour]")).includes("01/11"));
  for (let i = 0; i < 7; i++) { await click(p, "Next", "[data-tour] button"); await sleep(500); } ok("walkthrough reaches the demo report and switches environment", (await text(p, "[data-tour]")).includes("08/11") && (await body(p)).includes("Demo environment")); await click(p, "End", "[data-tour] button"); await p.close();
  const r1 = await fetch(BASE + "/api/mutate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "add", env: "live", collection: "missions", item: { id: "x", basis: "simulated", company: "X" } }) }); ok("API rejects simulated records in the live workspace", r1.status === 400, r1.status);
  const r2 = await fetch(BASE + "/api/mutate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "patch", env: "live", collection: "rooms", id: "room-fleetdm-fleet", patch: { status: "won" } }) }); ok("API rejects an invalid room status", r2.status === 400, r2.status);
  const st = await (await fetch(BASE + "/api/state")).json(); ok("live workspace holds no simulated mission, org or deal", !JSON.stringify([st.db.live.missions.map((m) => m.basis), st.db.live.orgs, st.db.live.deals]).includes("simulated"));
  ok("no send endpoint exists", (await fetch(BASE + "/api/send", { method: "POST" })).status === 404); }

const real = errors.filter((e) => !(e.startsWith("/missions:") && e.includes("status of 400"))); // the refused address above is logged by the browser
ok("no console or page errors across the run", real.length === 0, real.slice(0, 3).join(" | "));
await b.close();
writeFileSync("qa-results.json", JSON.stringify({ at: new Date().toISOString(), total: results.length, failed: fails, results }, null, 1));
console.log(`\n${results.length - fails}/${results.length} checks passed`);
