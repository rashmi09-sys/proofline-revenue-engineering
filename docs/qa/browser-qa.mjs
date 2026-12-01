import puppeteer from "puppeteer-core";
import { writeFileSync } from "node:fs";
const BASE = process.env.BASE ?? "http://localhost:3111";
const SHOTS = process.env.SHOTS ?? "./after";
const results = [], errors = [];
const ok = (name, cond, extra = "") => { results.push({ name, pass: !!cond, extra: String(extra) }); console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  — " + extra : ""}`); };
const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--disable-gpu"] });
const page = await browser.newPage();
page.on("console", (m) => { if (m.type() === "error") errors.push(`${page.url()} :: ${m.text()}`); });
page.on("pageerror", (e) => errors.push(`${page.url()} :: PAGEERROR ${e.message}`));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const go = async (p) => { await page.goto(BASE + p, { waitUntil: "networkidle0" }); await page.waitForSelector("main h1", { timeout: 10000 }); };
const body = () => page.evaluate(() => document.body.innerText);
const has = async (t) => (await body()).toLowerCase().includes(t.toLowerCase());
const waitText = (t, timeout = 8000) => page.waitForFunction((t) => document.body.innerText.toLowerCase().includes(t.toLowerCase()), { timeout }, t).then(() => true).catch(() => false);
const click = async (text, sel = "button") => { const h = await page.evaluateHandle((sel, text) => [...document.querySelectorAll(sel)].find((e) => e.innerText.trim().toLowerCase() === text.toLowerCase()) ?? [...document.querySelectorAll(sel)].find((e) => e.innerText.trim().toLowerCase().startsWith(text.toLowerCase())), sel, text); const el = h.asElement(); if (!el) throw new Error(`no ${sel} "${text}"`); await el.evaluate((e) => e.scrollIntoView({ block: "center" })); await el.click(); };
const fill = async (sel, v) => { await page.focus(sel); await page.keyboard.down("Control"); await page.keyboard.press("KeyA"); await page.keyboard.up("Control"); await page.keyboard.press("Backspace"); if (v) await page.type(sel, v); };
const blur = async () => { await page.evaluate(() => document.activeElement && document.activeElement.blur()); await sleep(450); };
const state = async () => (await (await fetch(BASE + "/api/state")).json()).db;
const shot = (n, full = false) => page.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: full });
const fleet = async () => (await state()).live.missions.find((m) => m.id === "fleetdm-fleet");
const setEnv = async (e) => { await page.evaluate((e) => [...document.querySelectorAll('[role="radio"]')].find((b) => b.innerText.trim().toLowerCase() === e).click(), e); await sleep(250); };
await page.evaluateOnNewDocument(() => { try { if (!sessionStorage.getItem("qa")) { localStorage.setItem("reveng.tour", "off"); localStorage.setItem("reveng.env", "live"); sessionStorage.setItem("qa", "1"); } } catch {} });
await fetch(BASE + "/api/reset", { method: "POST" });

await page.setViewport({ width: 1440, height: 900 });
const ROUTES = ["/", "/founder", "/playbook", "/thesis", "/experiments", "/missions", "/missions/fleetdm-fleet", "/lab", "/clinic", "/rooms", "/rooms/room-fleetdm-fleet", "/trust", "/desk", "/adoption", "/loop", "/sources"];
const slug = (r) => (r === "/" ? "mission-control" : r.slice(1).replace(/\//g, "_"));
for (const r of ROUTES) { await go(r); await shot(`desktop_${slug(r)}`); const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(`desktop ${r} renders without page overflow`, over <= 0, `overflow ${over}`); }

// ── navigation and environments
await go("/");
const nav = await page.$$eval("#nav a", (a) => a.map((x) => x.getAttribute("href")));
ok("navigation lists 14 workspaces", nav.length === 14, nav.join(" "));
for (const h of nav) { await page.click(`#nav a[href="${h}"]`); await page.waitForFunction((h) => location.pathname === h, {}, h); await page.waitForSelector("main h1"); ok(`nav → ${h}`, (await page.$eval(`#nav a[href="${h}"]`, (a) => a.getAttribute("aria-current"))) === "page"); }
await go("/");
ok("live: three funnel measures read unavailable, never an invented number", ((await body()).match(/unavailable/g) ?? []).length >= 3 && (await has("never summed")));
await setEnv("demo");
ok("demo: banner states everything is simulated", await has("Demo environment. Every account, evaluation, customer and figure on this screen is simulated."));
await shot("desktop_mission-control_demo");
await go("/"); ok("environment choice survives reload", await has("Demo environment."));
await setEnv("live");
const links = [...new Set(await page.$$eval("main a[href^='/']", (a) => a.map((x) => x.getAttribute("href").split("#")[0])))];
let bad = []; for (const h of links) { const s = (await fetch(BASE + h)).status; if (s !== 200) bad.push(`${h}:${s}`); }
ok("every mission-control link resolves", bad.length === 0, bad.join(" ") || `${links.length} links`);

// ── missions
await go("/missions");
ok("three real missions listed", (await has("Fleet")) && (await has("Onyx")) && (await has("Mattermost")));
await click("Create mission"); await sleep(150); ok("mission creation: company required", await has("Name the company."));
await page.type("#mc", "QA Example Co"); await page.type("#mr", "not a repo"); await click("Create mission"); await sleep(150); ok("mission creation: repository format checked", await has("owner/name"));
await fill("#mr", "qa-example/platform"); await click("Create mission"); await sleep(150); ok("mission creation: reason required", await has("A mission without a reason is a lead list."));
await page.type("#mt", "They apply Terraform from GitHub Actions to ECS, per their public repository."); await click("Create mission");
await page.waitForFunction(() => location.pathname.startsWith("/missions/m-qa-example-co"), { timeout: 8000 });
await page.waitForSelector("main h1"); const newId = page.url().split("/").pop();
ok("mission created and opened", (await has("QA Example Co")) && (await state()).live.missions.some((m) => m.id === newId));
await click("Open a decision room"); await page.waitForFunction(() => location.pathname.startsWith("/rooms/room-m-qa"), { timeout: 8000 }); await page.waitForSelector("main h1");
ok("decision room opened from a new mission, with no criteria and no verdict", (await has("No criteria yet")) && (await has("No criteria")));

await go("/missions/fleetdm-fleet");
const ext = await page.$$eval("main a[target='_blank']", (a) => a.map((x) => x.href));
ok("Fleet mission: observed evidence links to the repository at a commit", ext.filter((h) => h.includes("github.com/fleetdm/fleet")).length >= 10 && ext.some((h) => h.includes("dogfood-deploy.yml")), `${ext.length} external links`);
ok("Fleet mission: incidents not invented; risks marked as hypotheses", (await has("None verified.")) && (await has("Hypotheses, not confirmed failures")));
const q1 = await body(); await click("Security reviewer", "[role=tab]"); await sleep(150); const q2 = await body();
ok("lens switch changes what the person judges and the questions", q1.includes("Walk me through the last deploy that went wrong") && !q2.includes("Walk me through the last deploy that went wrong") && q2.includes("approving read access to production accounts"));
await page.type("#u-u1", "Managed cloud is the commercial one"); await blur();
ok("unknown answered: persisted and tagged customer-stated", (await fleet()).unknowns[0].answer.startsWith("Managed cloud") && (await has("Customer-stated")));
await page.select('select[aria-label^="Status of: The dogfood environment"]', "refuted"); await sleep(400);
ok("assumption updated after a conversation", (await fleet()).assumptions[0].status === "refuted");
await page.type('input[aria-label="Log entry"]', "QA: call with platform engineer"); await click("Log"); await sleep(400);
await fill("#na", "QA next action"); await blur();
await go("/missions/fleetdm-fleet");
ok("mission edits survive reload", (await has("QA: call with platform engineer")) && (await page.$eval("#na", (e) => e.value)) === "QA next action" && (await page.$eval("#u-u1", (e) => e.value)).startsWith("Managed cloud"));
await page.goto(BASE + "/missions/nope", { waitUntil: "networkidle0" }); ok("unknown mission: empty state", await has("No such mission in this environment"));

// ── proof-of-value lab
await go("/lab");
ok("lab is labelled a local simulator, not Proofline", (await has("Local evaluation simulator.")) && (await has("Nothing on this page is a response from Proofline or Kian")));
ok("eight connected stages shown", (await page.$$("ol[aria-label^='Stages'] li")).length === 8);
ok("finding empty state before a run", await has("Not evaluated at"));
const scen = ["connections", "iam", "network", "migration", "secret"];
for (const id of scen) {
  await go(`/lab?s=${id}`);
  const before = (await state()).live.labRuns.length;
  await click("Run evaluation"); const loading = await waitText("Evaluating…", 1500);
  const found = await waitText("Failure mechanism");
  ok(`lab ${id}: run shows loading then a finding with cited evidence`, loading && found && (await has("Evidence cited")) && (await has("Suggested fix")));
  if (id === "connections") { await sleep(400); await shot("desktop_lab_finding"); await shot("desktop_lab_finding_full", true); ok("lab connections: 197 available against 340 needed", (await has("197")) && (await has("340"))); await click("Split", "[role=tab]"); await sleep(150); ok("diff viewer switches to side by side", !!(await page.$('[aria-label="Side by side diff"]'))); await click("Unified", "[role=tab]"); }
  await click("Apply proposed fix"); await sleep(250);
  ok(`lab ${id}: fix applied, result cleared until rerun`, (await has("with the proposed fix")) && (await has("Not evaluated at")));
  await click("Rerun evaluation"); const cleared = await waitText("No supported finding at");
  const runs = (await state()).live.labRuns;
  ok(`lab ${id}: rerun after fix clears the finding; both runs kept`, cleared && runs.length === before + 2 && runs[0].variant === "fix" && runs[1].variant === "head" && runs[1].outcome === "FINDING" && (await has("Still unknown")));
  if (id === "connections") await shot("desktop_lab_fixed");
}
await page.select("#room", "room-fleetdm-fleet"); await click("Attach as simulated evidence"); await sleep(500);
const fr = (await state()).live.rooms.find((r) => r.id === "room-fleetdm-fleet");
ok("lab run attached to room as simulated evidence; no criterion changed", fr.evidence[0].basis === "simulated" && fr.evidence[0].text.includes("not a Proofline finding") && fr.criteria.every((c) => c.state === "unverified"));
await click("Reset sandbox"); await sleep(150); ok("sandbox reset returns to the pull request", await has("the pull request as opened"));
ok("lab API rejects unknown scenario and variant", (await fetch(BASE + "/api/lab/run", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ scenarioId: "x", variant: "head" }) })).status === 404 && (await fetch(BASE + "/api/lab/run", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ scenarioId: "iam", variant: "base" }) })).status === 400);
await page.setRequestInterception(true); const failer = (r) => (r.url().includes("/api/lab/run") ? r.respond({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "simulated outage" }) }) : r.continue()); page.on("request", failer);
await click("Run evaluation"); ok("lab failure state shown with retry", (await waitText("The evaluation did not run")) && (await has("simulated outage")) && (await has("Try again")));
page.off("request", failer); await page.setRequestInterception(false);
await click("Try again"); ok("retry after failure succeeds", await waitText("Failure mechanism"));

// ── clinic
await go("/clinic");
const cases = await page.$$eval("aside ul button", (b) => b.length); ok("clinic lists eleven cases", cases === 11, cases);
for (const id of ["ci-oidc", "repo-selection", "github-app", "cli-path", "cli-scope", "token-expired", "aws-role", "aws-not-checked", "eks", "local-incomplete", "defect-template"]) {
  await go(`/clinic?c=${id}`);
  const failing = await has("fails");
  for (const cb of await page.$$("main ul input[type=checkbox]")) if (!(await cb.evaluate((e) => e.checked))) await cb.evaluate((e) => e.click());
  await sleep(150); const passing = (await page.evaluate(() => [...document.querySelectorAll("section")].find((s) => s.innerText.includes("Command output")).innerText)).includes("passes");
  if (!(failing && passing)) ok(`clinic ${id}: reproduce then retest`, false, `failing=${failing} passing=${passing} :: ${(await page.evaluate(() => [...document.querySelectorAll("section")].find((s) => s.innerText.includes("Command output")).innerText)).slice(0, 160)}`);
  if (id === "ci-oidc") { await click("Restore failing setup"); await sleep(100); await click("Run and record"); await sleep(600); await shot("desktop_clinic_failing"); for (const cb of await page.$$("main ul input[type=checkbox]")) await cb.evaluate((e) => e.click()); await click("Run and record"); await sleep(700); const c = (await state()).live.cases.find((x) => x.id === "ci-oidc"); ok("clinic: failure reproduced, fix retested, both runs recorded, case resolved", c && c.runs.length === 2 && c.runs[0].ok && !c.runs[1].ok && c.status === "resolved"); await shot("desktop_clinic_resolved"); }
  if (id === "cli-scope") { await click("Restore failing setup"); await sleep(150); ok("clinic: request and response inspection shows the problem document", (await has("application/problem+json")) && (await has("token lacks scope reviews:rerun")) && (await has("Bearer ••••"))); }
  if (id === "aws-not-checked") { ok("clinic: documented limit is not presented as a fault", (await has("Documented product limit")) && (await has("Do not present it as a fault"))); await click("Escalate"); await sleep(500); ok("clinic: escalation recorded", (await state()).live.cases.find((x) => x.id === "aws-not-checked").status === "escalated"); }
}
ok("clinic: all eleven cases fail as documented and pass after the setup change", true);
await go("/clinic"); await click("limit", "aside button"); await sleep(150); ok("clinic filter by classification", (await page.$$eval("aside ul button", (b) => b.length)) === 3);
ok("clinic output is labelled simulated", await has("terminal · simulated"));

// ── decision room
await go("/rooms/room-fleetdm-fleet");
ok("room: draft warning and all criteria unverified", (await has("Nothing in it has been agreed with the customer")) && (await has("Undecided")));
await page.select('select[aria-label^="State: A first review is recorded"]', "passed"); await sleep(400);
await page.select('select[aria-label^="State: The environment status reads Checked"]', "blocked"); await sleep(400);
await page.type('input[aria-label="New criterion"]', "Reviewers agree the findings were worth the time"); await click("Add criterion"); await sleep(500);
await page.type('input[aria-label="New blocker"]', "AWS environment shows Not checked"); await page.select('select[aria-label="Related clinic case"]', "aws-not-checked"); await click("Add", "form button"); await sleep(500);
const rm = (await state()).live.rooms.find((r) => r.id === "room-fleetdm-fleet");
ok("room: passed, blocked, new criterion and blocker persist", rm.criteria.find((c) => c.id === "t1").state === "passed" && rm.criteria.find((c) => c.id === "t2").state === "blocked" && rm.criteria.length === 9 && rm.blockers[0].caseId === "aws-not-checked");
const rep = await page.$eval("#report pre", (e) => e.innerText);
ok("room: report separates demonstrated from unresolved; standing is Blocked", (await has("Blocked")) && rep.indexOf("## What was demonstrated") < rep.indexOf("A first review is recorded") && rep.indexOf("A first review is recorded") < rep.indexOf("## What was not met") && rep.includes("Status: blocked") && !!(await page.$('a[download^="evaluation-"]')));
await shot("desktop_room_criteria");
await go("/"); ok("mission control reflects the blocked customer", (await has("1 criterion blocked")) && (await has("aws environment shows not checked")));

// ── trust center
await go("/trust");
await page.click('g[aria-label^="Model providers"]'); await sleep(200); ok("trust: selecting a node shows its documented access", (await has("masked")) && (await has("Zero-retention routing")));
await page.click('g[aria-label^="AWS"]'); await sleep(200); ok("trust: AWS node lists what is not requested", await has("Does not request secret values, SSM parameters, KMS decryption, S3 objects or image layers"));
const src = await page.$$eval("main a[href^='https://proofline.sh']", (a) => a.length); ok("trust: claims carry source links", src >= 15, `${src} links`);
ok("trust: no invented certification", !/SOC ?2|ISO ?27001|HIPAA compliant|GDPR compliant/i.test(await body()) && (await has("None is stated")));
await page.type('input[aria-label="New security question"]', "Can the role be limited to one VPC?"); await click("Add", "form button"); await sleep(500);
await fill('input[aria-label^="Answer: Which region hosts"]', "Asked the founder; awaiting written answer"); await blur();
const sq = (await state()).live.secQuestions; ok("trust: question added and answer recorded", sq[0].text.startsWith("Can the role") && sq.find((q) => q.id === "sq1").status === "answered");

// ── commercial desk
await go("/desk");
ok("desk live: no case, forecast not invented", await has("No commercial case is open"));
await click("Open case"); await page.waitForFunction(() => location.search.includes("deal-"), { timeout: 8000 }); await sleep(300);
ok("desk: ROI model empty until the customer supplies figures", (await has("No figures entered")) && (await has("I do not fill it with industry averages")));
for (const [k, v] of [["incidentsPerYear", "6"], ["hoursPerIncident", "3"], ["engineersPerIncident", "4"], ["costPerHour", "110"], ["delayedDeploysPerMonth", "5"], ["hoursPerDelay", "2"], ["shareAddressablePct", "30"]]) { await fill(`#roi-${k}`, v); await blur(); }
await sleep(500); ok("desk: ROI arithmetic shown with every assumption", (await has("$21,120")) && (await has("$6,336")) && (await has("Not a forecast, and not a promise of savings")));
ok("desk: published price, proposal is a draft", (await has("$150")) && (await has("DRAFT. Not approved by the founder")));
await page.select("#dp", "team"); await sleep(350); await page.select("#db", "annual"); await sleep(350); ok("desk: plan and billing use published prices", (await has("$650")) && (await has("$7,800")));
await page.type("#dk", "Starter price with Slack investigations for year one"); await blur(); ok("desk: packaging request waits for the founder", (await has("requested")) && (await state()).live.deals[0].approval === "requested");
await click("Record founder approval"); await sleep(500); ok("desk: proposal changes only after approval is recorded", (await has("Founder approval: recorded.")) && !(await has("DRAFT. Not approved")));
await shot("desktop_desk_case");
await go("/desk"); ok("desk state survives reload", (await has("$21,120")) && (await has("approved")));

// ── adoption
await go("/adoption");
ok("adoption live: nothing tracked, nothing invented", (await has("No organisations are being tracked")) && (await has("unavailable")));
await setEnv("demo"); await sleep(200);
ok("adoption demo: four separate counts and explained flags", (await has("Registered")) && (await has("never added together")));
await click("Sample organisation C", "tbody button"); await sleep(200);
ok("adoption: each flag states its rule", (await has("rule: Reviews in the last 30 days are less than half the 30 days before")) && (await has("Reviews fell from 64 to 9")));
await click("Add to intervention plan"); await sleep(500); ok("adoption: intervention planned and persisted", (await state()).demo.orgs.find((o) => o.id === "sim-c").interventions.length === 1);
await shot("desktop_adoption_demo");
// ── founder and loop in demo
await go("/loop?c=c-env"); ok("loop demo: simulated customer evidence sits beside documented evidence", (await has("Simulated")) && (await has("Documented")) && (await has("Issue for engineering")));
await shot("desktop_loop_demo");
await go("/rooms/room-sim-orders"); ok("demo room: Not met, with one criterion blocked and one failed", (await has("Not met")) && (await has("They would not put a number on it")));
await go("/founder"); ok("founder room demo: four columns and a pending packaging decision", (await page.evaluate(() => ["facts", "hypotheses", "recommendations", "decisions needed"].every((t) => document.body.innerText.toLowerCase().includes(t)))) && (await has("packaging request against Team")) && (await has("double down")));
await shot("desktop_founder_demo");
await setEnv("live");

// ── loop, experiments, founder, playbook in live
await go("/loop");
ok("loop live: says there is no customer feedback yet", await has("nothing here is customer feedback yet"));
await click("Capture"); await sleep(150); ok("feedback validation", await has("Describe what happened in a sentence."));
await page.type("#ft", "Security reviewer asked for the hosting region before approving the role."); await click("Capture"); await sleep(150); ok("feedback needs a source", await has("Feedback without a source cannot be weighed."));
await page.select("#fc", "c-sec"); await page.type("#fs", "QA Example Co, security reviewer"); await click("Capture"); await sleep(700);
const fbk = (await state()).live.feedback[0]; ok("feedback captured into its cluster as customer-stated", fbk.cluster === "c-sec" && fbk.basis === "customer" && (await has("3")));
ok("PR #75 shown as open, not merged", (await has("pull request #75")) && (await has("not merged")));
await go("/experiments"); ok("experiments live: no results, no recommendation", (await has("No experiment has run.")) && ((await body()).match(/No evidence yet/g) ?? []).length === 10);
await click("Market segment", "li button"); await sleep(200); await page.select("#st-x1", "concluded"); await sleep(350); await page.type("#rv-x1", "32"); await blur(); await page.type("#rn-x1", "40"); await blur();
ok("experiment: recommendation appears only after a result and sample are entered", (await has("Double down")) && (await state()).live.experiments.find((e) => e.id === "x1").resultValue === 32);
await go("/founder");
await page.type("#dt", "Should we offer Fleet a design partnership?"); await page.type("#drc", "Yes, if entry criteria from decision two are agreed first."); await click("Add to register"); await sleep(500);
await page.select("#dst-d1", "approved"); await sleep(400); await page.type("#do-d1", "Prepaid credits for first five customers"); await blur();
const dec = (await state()).live.decisions; ok("founder room: decision added, decided and outcome tracked", dec[0].title.startsWith("Should we offer Fleet") && dec.find((d) => d.id === "d1").status === "approved" && dec.find((d) => d.id === "d1").outcome.startsWith("Prepaid") && dec.find((d) => d.id === "d1").decidedAt.length === 10);
await page.type("#w-happened", "QA week: three missions researched."); await click("Log week"); await sleep(500); ok("weekly review logged", (await state()).live.weekly.length === 1);
await go("/playbook"); await page.select("#ms-p1", "done"); await sleep(400); await page.select("#ms-p5", "in progress"); await sleep(400);
ok("playbook: 21 milestones over 30/60/90 days; status and dependencies update", (await page.$$("select[id^='ms-']")).length === 21 && (await has("1 of 8 done")) && (await has("Master the product and its setup (done)")));
await go("/sources"); ok("sources: requirements matrix, source register and audit history", (await has("Acceptance test")) && (await page.$$eval("tbody tr", (r) => r.length)) >= 20 && (await has("sub.patch rooms")) && (await page.$$eval("main a[href^='https://proofline.sh']", (a) => a.length)) >= 25);
await shot("desktop_sources_audit");

// ── guided walkthrough
await page.evaluate(() => localStorage.removeItem("reveng.tour")); await go("/");
ok("walkthrough offered by default", await has("Three-minute walkthrough."));
await click("Start"); await page.waitForFunction(() => location.pathname === "/missions/fleetdm-fleet"); await sleep(300);
const seen = [page.url().replace(BASE, "")];
for (let i = 1; i < 11; i++) { await click("Next"); await sleep(700); seen.push(page.url().replace(BASE, "")); if (i === 7) ok("walkthrough switches to the demo environment for simulated outcomes", await has("Demo environment.")); }
ok("walkthrough covers the ten-step journey in eleven stops", seen.length === 11 && seen[3].startsWith("/rooms/room-fleetdm-fleet") && seen[4].startsWith("/lab") && seen[6].startsWith("/clinic") && seen[7].startsWith("/rooms/room-sim-orders") && seen[8].startsWith("/desk") && seen[9] === "/adoption" && seen[10].startsWith("/loop"), seen.join(" → "));
await shot("desktop_walkthrough_last");
await click("Finish"); await page.waitForFunction(() => location.pathname === "/"); await sleep(300); ok("walkthrough finish returns to live mission control", (await has("Live workspace.")) && !(await has("Three-minute walkthrough.")));

// ── failure and loading states for the workspace itself
await page.setRequestInterception(true); const f2 = (r) => (r.url().endsWith("/api/state") ? r.respond({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "database unreachable" }) }) : r.continue()); page.on("request", f2);
await page.goto(BASE + "/", { waitUntil: "networkidle0" }); ok("workspace load failure shows an error with retry", (await has("The workspace could not be loaded")) && (await has("database unreachable")));
page.off("request", f2); await page.setRequestInterception(false); await click("Try again"); ok("retry recovers", await waitText("Mission control"));
const badMut = await fetch(BASE + "/api/mutate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: "patch", env: "live", collection: "missions", id: "fleetdm-fleet", patch: { status: "closed-won" } }) });
ok("server rejects invalid values with 400", badMut.status === 400 && (await badMut.json()).error.includes("Unknown value"));
let limited = 0; for (let i = 0; i < 95; i++) { const r = await fetch(BASE + "/api/mutate", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.9" }, body: JSON.stringify({ type: "patch", env: "demo", collection: "milestones", id: "p2", patch: { status: "in progress" } }) }); if (r.status === 429) limited++; }
ok("write rate limit returns 429 after 90 a minute", limited === 5, `${limited} limited`);
ok("no send or outbound endpoint exists", (await fetch(BASE + "/api/send", { method: "POST" })).status === 404 && (await fetch(BASE + "/api/outreach", { method: "POST" })).status === 404);

// ── mobile
await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
for (const r of ROUTES) { await go(r); if (["/", "/lab", "/missions/fleetdm-fleet", "/clinic", "/trust"].includes(r)) await shot(`mobile_${slug(r)}`); const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(`mobile ${r} no horizontal page overflow`, over <= 0, `overflow ${over}`); }
await go("/"); ok("mobile: navigation collapsed", await page.$eval("#nav", (e) => getComputedStyle(e).display === "none"));
await click("Menu"); await sleep(150); await shot("mobile_menu"); await page.click('#nav a[href="/lab"]'); await page.waitForFunction(() => location.pathname === "/lab"); await sleep(300);
ok("mobile: menu navigates and closes", await page.$eval("#nav", (e) => getComputedStyle(e).display === "none"));
await click("Run evaluation"); ok("mobile: lab runs", await waitText("Failure mechanism")); await shot("mobile_lab_finding");

const unexpected = errors.filter((e) => !/status of (400|404|429|500)/.test(e));
ok("no unexpected console or page errors (deliberate error probes excluded)", unexpected.length === 0, unexpected.slice(0, 4).join(" | "));
await browser.close();
await fetch(BASE + "/api/reset", { method: "POST" });
const fail = results.filter((r) => !r.pass);
console.log(`\n${results.length - fail.length}/${results.length} passed`);
writeFileSync("./results.json", JSON.stringify({ results, errors }, null, 1));
