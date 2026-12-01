/**
 * PROOF-OF-VALUE LAB: LOCAL EVALUATION SIMULATOR
 *
 * Nothing here is a response from Proofline or Kian. The repository, commits, environment
 * snapshot and findings are deterministic local fixtures. The evaluators are small rule
 * engines that read the fixture files and the fixture snapshot, so applying the proposed fix
 * really changes the outcome. Scenario mechanics follow Proofline's public documentation,
 * which each scenario links.
 */
export type Variant = "base" | "head" | "fix";

export interface LabFile { path: string; base: string; head: string; fix: string; note?: string }
export interface Fact { id: string; resource: string; attribute: string; value: string; source: string; observedAt: string; kind: "recorded" | "customer-stated" }
export interface GraphNode { id: string; label: string; sub: string; x: number; y: number }
export interface GraphEdge { from: string; to: string; label?: string }
export interface Citation { kind: "code" | "infrastructure" | "customer-stated"; ref: string; value: string; observedAt?: string }
export interface LabFinding { title: string; trigger: string; mechanism: string; citations: Citation[]; suggestedFix: string; math?: { label: string; available: number; needed: number }; affects: string[]; brokenEdges: [string, string][] }
export const ENGINE = "LOCAL SIMULATOR (not Proofline, not Kian)";
export interface LabResult { outcome: "FINDING" | "NO_SUPPORTED_FINDING"; findings: LabFinding[]; unknowns: string[]; checked: string[]; metric?: { label: string; available: number; needed: number }; engine?: string }

export interface Scenario {
  id: string;
  title: string;
  family: string;
  pr: { number: number; title: string; author: string; intent: string };
  commits: Record<Variant, string>;
  files: LabFile[];
  workflow: { file: string; name: string; steps: string[] };
  service: string;
  graph: { nodes: GraphNode[]; edges: GraphEdge[] };
  snapshot: Fact[];
  docs: { label: string; url: string }[];
  customerExplanation: string;
  businessImpact: string;
  engineeringImpact: string;
  limits: string[];
  evaluate: (files: Record<string, string>, snapshot: Fact[]) => LabResult;
}

export const LAB_REPO = "revenue-engineering-lab/orders-platform";
export const LAB_ENV = "orders-prod (fixture)";
const T = "2026-12-01T09:12:00Z";
const fact = (id: string, resource: string, attribute: string, value: string, source: string, kind: Fact["kind"] = "recorded", observedAt = T): Fact => ({ id, resource, attribute, value, source, observedAt, kind });
const val = (s: Fact[], id: string) => s.find((f) => f.id === id)?.value ?? "";
const num = (text: string, re: RegExp, fallback: number) => { const m = text.match(re); return m ? Number(m[1]) : fallback; };
const ALWAYS = "No supported finding does not establish that the deployment will succeed.";

/* ───────────── 1. connection exhaustion ───────────── */
const connections: Scenario = {
  id: "connections",
  title: "Scaling the API exhausts database connections",
  family: "Capacity",
  pr: { number: 214, title: "Scale api to 8 tasks ahead of the launch", author: "staff-engineer", intent: "Double API capacity before a marketing launch." },
  commits: { base: "9d1c0aa", head: "a3f9c12", fix: "c7e41d8" },
  files: [
    {
      path: "infra/ecs/api.tf",
      base: `resource "aws_ecs_service" "api" {\n  name            = "api"\n  cluster         = aws_ecs_cluster.orders.id\n  task_definition = aws_ecs_task_definition.api.arn\n  desired_count   = 4\n\n  deployment_minimum_healthy_percent = 100\n  deployment_maximum_percent         = 200\n}`,
      head: `resource "aws_ecs_service" "api" {\n  name            = "api"\n  cluster         = aws_ecs_cluster.orders.id\n  task_definition = aws_ecs_task_definition.api.arn\n  desired_count   = 8\n\n  deployment_minimum_healthy_percent = 100\n  deployment_maximum_percent         = 200\n}`,
      fix: `resource "aws_ecs_service" "api" {\n  name            = "api"\n  cluster         = aws_ecs_cluster.orders.id\n  task_definition = aws_ecs_task_definition.api.arn\n  desired_count   = 8\n\n  deployment_minimum_healthy_percent = 100\n  deployment_maximum_percent         = 150\n}`,
    },
    {
      path: "services/api/src/db/pool.ts",
      note: "Unchanged by the pull request. Read because the pool size bounds demand per task.",
      base: `import { Pool } from "pg";\n\nexport const pool = new Pool({\n  connectionString: process.env.DATABASE_URL,\n  max: 20,\n  idleTimeoutMillis: 30_000,\n});`,
      head: `import { Pool } from "pg";\n\nexport const pool = new Pool({\n  connectionString: process.env.DATABASE_URL,\n  max: 20,\n  idleTimeoutMillis: 30_000,\n});`,
      fix: `import { Pool } from "pg";\n\nexport const pool = new Pool({\n  connectionString: process.env.DATABASE_URL,\n  max: 12,\n  idleTimeoutMillis: 30_000,\n});`,
    },
  ],
  workflow: { file: ".github/workflows/deploy.yml", name: "Deploy orders-prod", steps: ["docker build and push api image", "terraform plan", "terraform apply"] },
  service: "ECS service api",
  graph: {
    nodes: [
      { id: "alb", label: "alb", sub: "ELB", x: 0, y: 1 },
      { id: "api", label: "api", sub: "ECS service", x: 1, y: 1 },
      { id: "db", label: "orders-db", sub: "RDS postgres", x: 2, y: 1 },
      { id: "worker", label: "worker", sub: "ECS service", x: 1, y: 2 },
    ],
    edges: [{ from: "alb", to: "api" }, { from: "api", to: "db", label: "pool" }, { from: "worker", to: "db" }],
  },
  snapshot: [
    fact("db.max", "rds:orders-db", "max_connections", "200", "RDS control plane, DB parameter group"),
    fact("db.reserved", "rds:orders-db", "superuser_reserved_connections", "3", "RDS control plane, DB parameter group"),
    fact("ecs.running", "ecs:orders/api", "running tasks", "4", "ECS services and running tasks"),
    fact("other", "rds:orders-db", "connections held by other clients", "20", "Told to us by the customer; not in recorded inventory", "customer-stated", "2026-11-28T14:00:00Z"),
  ],
  docs: [
    { label: "Proofline's connection limit example", url: "https://proofline.sh/learn/connection-limits/" },
    { label: "Change checks", url: "https://proofline.sh/product/change-checks/" },
  ],
  customerExplanation:
    "The pull request doubles the API from 4 to 8 tasks. During a rolling deploy ECS may run old and new tasks side by side, up to 16 here. Each task can open 20 database connections. The database accepts 197 from ordinary clients. So the rollout can ask for more connections than exist, and new tasks may never become healthy.",
  businessImpact:
    "The change is meant to add capacity before a launch. If the rollout stalls, the launch starts on the old capacity or on a half-finished deployment, and the people who would be handling launch traffic are instead working out why healthy code will not start.",
  engineeringImpact: "A stalled or rolled-back deployment, connection errors for the running API and the worker, and time spent diagnosing a failure that no test reproduces because tests do not run 16 tasks against the production limit.",
  limits: [
    "The pool maximum is an upper bound on demand, not what a task opens at start. A lazy pool may pass health checks and fail later under traffic.",
    "The 20 connections held by other clients is a customer statement. Recorded inventory does not show application connection behaviour.",
    "Slot arithmetic says nothing about CPU, memory or I/O at the higher task count.",
  ],
  evaluate(files, snapshot) {
    const tf = files["infra/ecs/api.tf"], pool = files["services/api/src/db/pool.ts"];
    const desired = num(tf, /desired_count\s*=\s*(\d+)/, 0), maxPct = num(tf, /deployment_maximum_percent\s*=\s*(\d+)/, 200);
    const perTask = num(pool, /max:\s*(\d+)/, 10);
    const available = Number(val(snapshot, "db.max")) - Number(val(snapshot, "db.reserved"));
    const other = Number(val(snapshot, "other"));
    const ceiling = Math.floor((desired * maxPct) / 100);
    const needed = ceiling * perTask + other;
    const checked = [`Rollout ceiling: ${desired} tasks × ${maxPct}% = ${ceiling} tasks`, `Demand: ${ceiling} × ${perTask} + ${other} = ${needed}`, `Available: ${val(snapshot, "db.max")} − ${val(snapshot, "db.reserved")} = ${available}`];
    const unknowns = ["Whether the pool opens all connections at start or grows lazily.", "Actual connection use during a deploy window; telemetry would show it.", ALWAYS];
    const metric = { label: "connections", available, needed };
    if (needed <= available) return { outcome: "NO_SUPPORTED_FINDING", findings: [], unknowns: [...unknowns, perTask < 20 ? "A smaller pool can lengthen query wait under load. Load test before relying on it." : ""].filter(Boolean), checked, metric };
    return {
      outcome: "FINDING", unknowns, checked, metric,
      findings: [{
        title: "Connections run out before new tasks are healthy",
        trigger: `desired_count rises to ${desired} with deployment_maximum_percent = ${maxPct}`,
        mechanism: `During the rollout up to ${ceiling} tasks may run. Each can open ${perTask} connections, and other clients hold ${other}. That is ${needed} against ${available} available, so replacement tasks can be refused connections and fail their health checks. The 100% minimum stops ECS from retiring an old task first.`,
        citations: [
          { kind: "code", ref: "infra/ecs/api.tf", value: `desired_count = ${desired}, deployment_maximum_percent = ${maxPct}` },
          { kind: "code", ref: "services/api/src/db/pool.ts", value: `max: ${perTask}` },
          { kind: "infrastructure", ref: "rds:orders-db max_connections", value: val(snapshot, "db.max"), observedAt: T },
          { kind: "infrastructure", ref: "rds:orders-db superuser_reserved_connections", value: val(snapshot, "db.reserved"), observedAt: T },
          { kind: "customer-stated", ref: "other clients", value: String(other) },
        ],
        suggestedFix: "Lower the pool maximum to 12 and the rollout maximum to 150%. The ceiling becomes 12 tasks: 12 × 12 + 20 = 164, leaving 33 free. Load test the smaller pool.",
        math: { label: "connections", available, needed },
        affects: ["api", "db", "worker"], brokenEdges: [["api", "db"]],
      }],
    };
  },
};

/* ───────────── 2. IAM ───────────── */
const SDK_ACTIONS: Record<string, string> = { GetObjectCommand: "s3:GetObject", ListObjectsV2Command: "s3:ListBucket", PutObjectCommand: "s3:PutObject" };
const iam: Scenario = {
  id: "iam",
  title: "Tightening a task role removes a permission the service uses at start",
  family: "Permissions",
  pr: { number: 221, title: "Tighten the api task role", author: "platform-engineer", intent: "Remove permissions flagged as broad in a security review." },
  commits: { base: "a3f9c12", head: "4be2f70", fix: "e19a5c3" },
  files: [
    {
      path: "infra/iam/api_task.tf",
      base: `data "aws_iam_policy_document" "api_task" {\n  statement {\n    actions   = ["s3:GetObject", "s3:ListBucket"]\n    resources = [\n      aws_s3_bucket.app_config.arn,\n      "\${aws_s3_bucket.app_config.arn}/*",\n    ]\n  }\n}`,
      head: `data "aws_iam_policy_document" "api_task" {\n  statement {\n    actions   = ["s3:ListBucket"]\n    resources = [\n      aws_s3_bucket.app_config.arn,\n    ]\n  }\n}`,
      fix: `data "aws_iam_policy_document" "api_task" {\n  statement {\n    actions   = ["s3:ListBucket"]\n    resources = [aws_s3_bucket.app_config.arn]\n  }\n  statement {\n    actions   = ["s3:GetObject"]\n    resources = ["\${aws_s3_bucket.app_config.arn}/config/*"]\n  }\n}`,
    },
    {
      path: "services/api/src/boot/config.ts",
      note: "Unchanged by the pull request. It is why the permission is still needed.",
      base: `import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";\n\nconst s3 = new S3Client({});\n\nexport async function loadConfig() {\n  const res = await s3.send(new GetObjectCommand({\n    Bucket: process.env.APP_CONFIG_BUCKET,\n    Key: "config/api.json",\n  }));\n  return JSON.parse(await res.Body!.transformToString());\n}`,
      head: "", fix: "",
    },
  ],
  workflow: { file: ".github/workflows/deploy.yml", name: "Deploy orders-prod", steps: ["terraform plan", "terraform apply"] },
  service: "ECS service api",
  graph: {
    nodes: [
      { id: "api", label: "api", sub: "ECS service", x: 0, y: 1 },
      { id: "role", label: "orders-api-task", sub: "IAM role", x: 1, y: 0 },
      { id: "bucket", label: "app-config", sub: "S3 bucket", x: 2, y: 1 },
    ],
    edges: [{ from: "api", to: "role", label: "task role" }, { from: "api", to: "bucket", label: "s3:GetObject" }],
  },
  snapshot: [
    fact("role.policy", "iam:orders-api-task", "inline policy actions", "s3:GetObject, s3:ListBucket", "IAM roles with trust, inline and attached policies"),
    fact("taskdef.role", "ecs:taskdef api:42", "taskRoleArn", "arn:aws:iam::111122223333:role/orders-api-task", "ECS task definitions referenced by services"),
    fact("ecs.running", "ecs:orders/api", "running tasks", "8", "ECS services and running tasks"),
  ],
  docs: [
    { label: "Scheduled scans: the role-and-config example", url: "https://proofline.sh/product/scheduled-scans/" },
    { label: "What Kian reads from IAM", url: "https://proofline.sh/guides/github-aws/" },
  ],
  customerExplanation:
    "The pull request removes s3:GetObject from the API's task role. The API still reads its configuration from S3 when it starts. Running tasks already hold their configuration, so nothing fails at merge. The next task that starts cannot read its config and exits.",
  businessImpact:
    "This kind of failure is delayed: it appears at the next deploy, restart or scale-out, possibly days later and attributed to an unrelated change. The cost is the time to connect an outage back to a permissions clean-up nobody remembers.",
  engineeringImpact: "The next API start fails. A scale-out during an incident would add tasks that crash, which is when extra capacity is most needed.",
  limits: [
    "The required action is inferred from an SDK call in the code. A code path that builds the call dynamically would not be seen.",
    "S3 objects are not read, so whether config/api.json exists is not established.",
  ],
  evaluate(files, snapshot) {
    const tf = files["infra/iam/api_task.tf"], code = files["services/api/src/boot/config.ts"];
    const needed = Object.entries(SDK_ACTIONS).filter(([cmd]) => new RegExp(`new ${cmd}\\(`).test(code)).map(([, a]) => a);
    const granted = [...tf.matchAll(/"(s3:[A-Za-z*]+)"/g)].map((m) => m[1]);
    const missing = needed.filter((a) => !granted.includes(a) && !granted.includes("s3:*"));
    const checked = [`Actions the code calls: ${needed.join(", ") || "none found"}`, `Actions the changed policy grants: ${granted.join(", ") || "none"}`, `Role in use by: ${val(snapshot, "taskdef.role").split("/").pop()} on task definition api:42`];
    const unknowns = ["Whether the object the service reads exists. S3 objects are not read.", ALWAYS];
    if (!missing.length) return { outcome: "NO_SUPPORTED_FINDING", findings: [], unknowns, checked };
    return {
      outcome: "FINDING", unknowns, checked,
      findings: [{
        title: "The next API start cannot read its configuration",
        trigger: `The policy for orders-api-task no longer grants ${missing.join(", ")}`,
        mechanism: `services/api reads config/api.json from the app-config bucket at start using ${missing.join(", ")}. The role attached to the running task definition is the one this change edits. Tasks already running are unaffected; any task started after the apply fails at boot.`,
        citations: [
          { kind: "code", ref: "infra/iam/api_task.tf", value: `actions = [${granted.map((g) => `"${g}"`).join(", ")}]` },
          { kind: "code", ref: "services/api/src/boot/config.ts", value: "new GetObjectCommand({ Key: \"config/api.json\" })" },
          { kind: "infrastructure", ref: "ecs:taskdef api:42 taskRoleArn", value: "role/orders-api-task", observedAt: T },
          { kind: "infrastructure", ref: "iam:orders-api-task inline policy (before)", value: val(snapshot, "role.policy"), observedAt: T },
        ],
        suggestedFix: "Keep s3:GetObject but scope it to the config/ prefix, which meets the security review's intent without removing what the service needs.",
        affects: ["api", "role", "bucket"], brokenEdges: [["api", "bucket"]],
      }],
    };
  },
};

/* ───────────── 3. network ───────────── */
function inCidr(ip: string, cidr: string): boolean {
  const [net, bitsS] = cidr.split("/"); const bits = Number(bitsS);
  const n = (a: string) => a.split(".").reduce((acc, o) => (acc << 8) + Number(o), 0) >>> 0;
  const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0;
  return (n(ip) & mask) === (n(net) & mask);
}
const network: Scenario = {
  id: "network",
  title: "Narrowing a security group cuts off tasks in one subnet",
  family: "Network",
  pr: { number: 229, title: "Restrict database ingress to the app subnet", author: "platform-engineer", intent: "Stop the whole VPC from reaching the database." },
  commits: { base: "e19a5c3", head: "71d0b9e", fix: "0fa6622" },
  files: [{
    path: "infra/network/db_sg.tf",
    base: `resource "aws_security_group_rule" "db_ingress" {\n  type              = "ingress"\n  security_group_id = aws_security_group.db.id\n  from_port         = 5432\n  to_port           = 5432\n  protocol          = "tcp"\n  cidr_blocks       = ["10.0.0.0/16"]\n}`,
    head: `resource "aws_security_group_rule" "db_ingress" {\n  type              = "ingress"\n  security_group_id = aws_security_group.db.id\n  from_port         = 5432\n  to_port           = 5432\n  protocol          = "tcp"\n  cidr_blocks       = ["10.0.2.0/24"]\n}`,
    fix: `resource "aws_security_group_rule" "db_ingress" {\n  type                     = "ingress"\n  security_group_id        = aws_security_group.db.id\n  from_port                = 5432\n  to_port                  = 5432\n  protocol                 = "tcp"\n  source_security_group_id = aws_security_group.api.id\n}`,
  }],
  workflow: { file: ".github/workflows/deploy.yml", name: "Deploy orders-prod", steps: ["terraform plan", "terraform apply"] },
  service: "RDS orders-db security group",
  graph: {
    nodes: [
      { id: "a", label: "api tasks", sub: "subnet-a 10.0.1.0/24", x: 0, y: 0 },
      { id: "b", label: "api tasks", sub: "subnet-b 10.0.2.0/24", x: 0, y: 2 },
      { id: "sg", label: "sg-db", sub: "security group", x: 1, y: 1 },
      { id: "db", label: "orders-db", sub: "RDS postgres", x: 2, y: 1 },
    ],
    edges: [{ from: "a", to: "sg", label: "5432" }, { from: "b", to: "sg", label: "5432" }, { from: "sg", to: "db" }],
  },
  snapshot: [
    fact("eni.1", "ec2:eni api task", "private IP, subnet-a", "10.0.1.37", "EC2 network interfaces"),
    fact("eni.2", "ec2:eni api task", "private IP, subnet-a", "10.0.1.52", "EC2 network interfaces"),
    fact("eni.3", "ec2:eni api task", "private IP, subnet-b", "10.0.2.18", "EC2 network interfaces"),
    fact("eni.sg", "ec2:eni api task", "security groups", "sg-api", "EC2 network interfaces"),
    fact("db.sg", "rds:orders-db", "vpc security groups", "sg-db", "RDS instances from the control plane"),
  ],
  docs: [
    { label: "What Kian reads from EC2 networking", url: "https://proofline.sh/guides/github-aws/" },
    { label: "Terraform pull request review", url: "https://proofline.sh/integrations/terraform/" },
  ],
  customerExplanation:
    "The pull request narrows who may reach the database from the whole VPC to one subnet. The API runs tasks in two subnets. Tasks in the other subnet lose their path to the database as soon as the rule is applied.",
  businessImpact:
    "Roughly two thirds of API tasks would start failing database calls the moment the apply finishes, with no deploy of application code to point at. The intent, least privilege, is right; the diff alone does not show which subnets are in use.",
  engineeringImpact: "Immediate connection timeouts for tasks in subnet-a. The load balancer keeps routing to them until health checks fail.",
  limits: [
    "Target health and listener rules are not read, so how quickly unhealthy tasks leave rotation is not established.",
    "Only the task network interfaces recorded at snapshot time are considered. Tasks placed later may land elsewhere.",
  ],
  evaluate(files, snapshot) {
    const tf = files["infra/network/db_sg.tf"];
    const cidrs = [...tf.matchAll(/"(\d+\.\d+\.\d+\.\d+\/\d+)"/g)].map((m) => m[1]);
    const viaSg = /source_security_group_id\s*=\s*aws_security_group\.api\.id/.test(tf);
    const enis = snapshot.filter((f) => f.id.startsWith("eni.") && f.id !== "eni.sg");
    const blocked = viaSg ? [] : enis.filter((e) => !cidrs.some((c) => inCidr(e.value, c)));
    const checked = [viaSg ? "Ingress source: security group sg-api (matches the recorded task interfaces)" : `Ingress source CIDRs: ${cidrs.join(", ")}`, `Recorded api task interfaces: ${enis.map((e) => e.value).join(", ")}`];
    const unknowns = ["Other clients of the database (workers, jobs, bastions) that are not in this snapshot.", ALWAYS];
    const metric = { label: "task interfaces with a path", available: enis.length - blocked.length, needed: enis.length };
    if (!blocked.length) return { outcome: "NO_SUPPORTED_FINDING", findings: [], unknowns, checked, metric };
    return {
      outcome: "FINDING", unknowns, checked, metric,
      findings: [{
        title: `${blocked.length} of ${enis.length} API tasks lose their path to the database`,
        trigger: `Ingress on sg-db port 5432 narrows to ${cidrs.join(", ")}`,
        mechanism: `Recorded API task interfaces at ${blocked.map((b) => b.value).join(" and ")} are outside ${cidrs.join(", ")}. After the apply their connections to orders-db on 5432 are no longer allowed.`,
        citations: [
          { kind: "code", ref: "infra/network/db_sg.tf", value: `cidr_blocks = [${cidrs.map((c) => `"${c}"`).join(", ")}]` },
          ...blocked.map((b) => ({ kind: "infrastructure" as const, ref: `${b.resource} (${b.attribute})`, value: b.value, observedAt: b.observedAt })),
          { kind: "infrastructure", ref: "rds:orders-db vpc security groups", value: "sg-db", observedAt: T },
        ],
        suggestedFix: "Allow the API's security group as the source instead of a CIDR. Access then follows the tasks wherever they are placed.",
        math: { label: "task interfaces", available: enis.length - blocked.length, needed: enis.length },
        affects: ["a", "sg", "db"], brokenEdges: [["a", "sg"]],
      }],
    };
  },
};

/* ───────────── 4. migration ───────────── */
const migration: Scenario = {
  id: "migration",
  title: "A column rename breaks the application version still running",
  family: "Migration",
  pr: { number: 236, title: "Rename orders.status to state", author: "backend-engineer", intent: "Align the column name with the domain model." },
  commits: { base: "0fa6622", head: "5c8d3ab", fix: "b24e7f1" },
  files: [
    {
      path: "db/migrations/0042_orders_state.sql",
      base: "",
      head: "ALTER TABLE orders RENAME COLUMN status TO state;",
      fix: "-- Expand only. Readers move in a later release; the old column is dropped last.\nALTER TABLE orders ADD COLUMN state text;",
    },
    {
      path: "services/api/src/orders/repo.ts",
      base: `export async function getStatus(db: Db, id: string) {\n  const { rows } = await db.query(\n    "SELECT status FROM orders WHERE id = $1", [id],\n  );\n  return rows[0]?.status;\n}`,
      head: `export async function getStatus(db: Db, id: string) {\n  const { rows } = await db.query(\n    "SELECT state FROM orders WHERE id = $1", [id],\n  );\n  return rows[0]?.state;\n}`,
      fix: `export async function getStatus(db: Db, id: string) {\n  const { rows } = await db.query(\n    "SELECT status FROM orders WHERE id = $1", [id],\n  );\n  return rows[0]?.status;\n}\n\nexport async function setStatus(db: Db, id: string, value: string) {\n  await db.query(\n    "UPDATE orders SET status = $1, state = $1 WHERE id = $2", [value, id],\n  );\n}`,
    },
  ],
  workflow: { file: ".github/workflows/deploy.yml", name: "Deploy orders-prod", steps: ["run database migrations", "docker build and push api image", "update ECS service"] },
  service: "RDS orders-db and ECS service api",
  graph: {
    nodes: [
      { id: "old", label: "api @0fa6622", sub: "serving now", x: 0, y: 0 },
      { id: "new", label: "api @5c8d3ab", sub: "this change", x: 0, y: 2 },
      { id: "db", label: "orders-db", sub: "table orders", x: 2, y: 1 },
    ],
    edges: [{ from: "old", to: "db", label: "SELECT status" }, { from: "new", to: "db", label: "SELECT state" }],
  },
  snapshot: [
    fact("serving", "ecs:orders/api", "commit served by running tasks", "0fa6622", "ECS task definitions, bound to commits by build attestation"),
    fact("db.engine", "rds:orders-db", "engine", "postgres 16.4", "RDS instances from the control plane"),
    fact("order", ".github/workflows/deploy.yml", "step order", "migrations run before the service update", "Workflow file at the reviewed commit"),
  ],
  docs: [
    { label: "Database migration review checklist", url: "https://proofline.sh/learn/database-migration-review/" },
    { label: "Check a migration against the previous application", url: "https://proofline.sh/help/migration-compatibility/" },
  ],
  customerExplanation:
    "The migration renames a column and the same pull request updates the code to match, so tests pass. But the workflow runs migrations before it replaces the API. For that window the version still serving traffic asks for a column that no longer exists.",
  businessImpact:
    "Every order-status read fails from the moment the migration commits until the last old task is replaced, and a rollback of the application does not help because the schema has already moved.",
  engineeringImpact: "Errors on the running version during the rollout, and no safe rollback: the previous release cannot run against the renamed column.",
  limits: [
    "Proofline's documented check runs the previous version's tests against the migrated schema in a sandbox. This simulator only matches the renamed column against the previous version's source.",
    "Database tables are not queried, so row counts, lock time and backfill duration are not established.",
    "Other readers of the table (workers, jobs, other services) are outside this fixture.",
  ],
  evaluate(files, snapshot) {
    const sql = files["db/migrations/0042_orders_state.sql"];
    const serving = val(snapshot, "serving");
    const prev = migration.files[1].base;
    const breaking = [...sql.matchAll(/RENAME COLUMN (\w+) TO (\w+)|DROP COLUMN (\w+)/gi)].map((m) => m[1] ?? m[3]);
    const used = breaking.filter((c) => new RegExp(`\\b${c}\\b`).test(prev));
    const checked = [`Schema changes found: ${sql.replace(/--.*\n/g, "").trim() || "none"}`, `Commit served by running tasks: ${serving}`, `Columns the serving version reads that this migration removes: ${used.join(", ") || "none"}`];
    const unknowns = ["Whether other services or jobs read this table.", "Lock time and table size. Database tables are not queried.", ALWAYS];
    if (!used.length) return { outcome: "NO_SUPPORTED_FINDING", findings: [], unknowns, checked };
    return {
      outcome: "FINDING", unknowns, checked,
      findings: [{
        title: "The running version fails on the migrated schema",
        trigger: `0042_orders_state.sql removes column ${used.join(", ")} under its old name`,
        mechanism: `Running tasks serve commit ${serving}, which runs "SELECT ${used[0]} FROM orders". The deploy workflow applies migrations before it updates the service, so that query fails from the migration's commit until every old task is gone. Rolling the application back does not restore the column.`,
        citations: [
          { kind: "code", ref: "db/migrations/0042_orders_state.sql", value: sql.trim() },
          { kind: "code", ref: `services/api/src/orders/repo.ts @${serving}`, value: `SELECT ${used[0]} FROM orders WHERE id = $1` },
          { kind: "infrastructure", ref: "ecs:orders/api commit served", value: serving, observedAt: T },
          { kind: "code", ref: ".github/workflows/deploy.yml", value: "run database migrations → update ECS service" },
        ],
        suggestedFix: "Expand and contract. This release only adds the new column and writes both. Readers switch in a later release, and the old column is dropped after every supported rollback target has stopped using it.",
        affects: ["old", "db"], brokenEdges: [["old", "db"]],
      }],
    };
  },
};

/* ───────────── 5. missing secret access ───────────── */
const arnMatch = (pattern: string, arn: string) => new RegExp("^" + pattern.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*") + "$").test(arn);
const secret: Scenario = {
  id: "secret",
  title: "A new secret reference the execution role cannot read",
  family: "Secrets and configuration",
  pr: { number: 243, title: "Verify Stripe webhooks in the worker", author: "backend-engineer", intent: "Add signature verification, which needs a signing secret at runtime." },
  commits: { base: "b24e7f1", head: "d90c1e4", fix: "3a77f05" },
  files: [
    {
      path: "infra/ecs/worker_taskdef.tf",
      base: `secrets = [\n  { name = "DATABASE_URL", valueFrom = "arn:aws:secretsmanager:eu-central-1:111122223333:secret:orders/db-url" },\n]`,
      head: `secrets = [\n  { name = "DATABASE_URL", valueFrom = "arn:aws:secretsmanager:eu-central-1:111122223333:secret:orders/db-url" },\n  { name = "STRIPE_WEBHOOK_SECRET", valueFrom = "arn:aws:secretsmanager:eu-central-1:111122223333:secret:orders/stripe-webhook" },\n]`,
      fix: `secrets = [\n  { name = "DATABASE_URL", valueFrom = "arn:aws:secretsmanager:eu-central-1:111122223333:secret:orders/db-url" },\n  { name = "STRIPE_WEBHOOK_SECRET", valueFrom = "arn:aws:secretsmanager:eu-central-1:111122223333:secret:orders/stripe-webhook" },\n]`,
    },
    {
      path: "infra/iam/worker_execution.tf",
      base: `statement {\n  actions   = ["secretsmanager:GetSecretValue"]\n  resources = [\n    "arn:aws:secretsmanager:eu-central-1:111122223333:secret:orders/db-url*",\n  ]\n}`,
      head: `statement {\n  actions   = ["secretsmanager:GetSecretValue"]\n  resources = [\n    "arn:aws:secretsmanager:eu-central-1:111122223333:secret:orders/db-url*",\n  ]\n}`,
      fix: `statement {\n  actions   = ["secretsmanager:GetSecretValue"]\n  resources = [\n    "arn:aws:secretsmanager:eu-central-1:111122223333:secret:orders/db-url*",\n    "arn:aws:secretsmanager:eu-central-1:111122223333:secret:orders/stripe-webhook*",\n  ]\n}`,
    },
  ],
  workflow: { file: ".github/workflows/deploy.yml", name: "Deploy orders-prod", steps: ["docker build and push worker image", "terraform plan", "terraform apply"] },
  service: "ECS service worker",
  graph: {
    nodes: [
      { id: "worker", label: "worker", sub: "ECS service", x: 0, y: 1 },
      { id: "exec", label: "worker-execution", sub: "IAM role", x: 1, y: 0 },
      { id: "secret", label: "orders/stripe-webhook", sub: "Secrets Manager", x: 2, y: 1 },
    ],
    edges: [{ from: "worker", to: "exec", label: "execution role" }, { from: "exec", to: "secret", label: "GetSecretValue" }],
  },
  snapshot: [
    fact("exec.policy", "iam:orders-worker-execution", "GetSecretValue resources", "secret:orders/db-url*", "IAM roles with trust, inline and attached policies"),
    fact("taskdef.exec", "ecs:taskdef worker:17", "executionRoleArn", "role/orders-worker-execution", "ECS task definitions referenced by services"),
    fact("secret.exists", "secretsmanager:orders/stripe-webhook", "exists", "not established", "Secret values and SSM parameters are not requested by the documented AWS role"),
  ],
  docs: [
    { label: "What the AWS role does not request", url: "https://proofline.sh/security/" },
    { label: "Scheduled scans: identity and secrets", url: "https://proofline.sh/product/scheduled-scans/" },
  ],
  customerExplanation:
    "The worker's task definition now asks ECS to inject a new secret. ECS fetches secrets with the task's execution role before the container starts. That role is only allowed to read the database URL, so the new worker tasks cannot start.",
  businessImpact:
    "The worker processes payments webhooks. If new tasks cannot start, the rollout stalls and webhooks queue or are retried by the provider until someone notices. The fix is one line, if it is seen before the apply.",
  engineeringImpact: "New worker tasks stop at start with an access error fetching the secret. Old tasks keep running until the deployment gives up or is forced.",
  limits: [
    "Whether the secret exists is not established: the documented AWS role does not request secret values or SSM parameters.",
    "A resource policy on the secret or a KMS key policy could also deny access. Neither is in this snapshot.",
  ],
  evaluate(files, snapshot) {
    const td = files["infra/ecs/worker_taskdef.tf"], pol = files["infra/iam/worker_execution.tf"];
    const refs = [...td.matchAll(/valueFrom\s*=\s*"(arn:aws:secretsmanager:[^"]+)"/g)].map((m) => m[1]);
    const allowed = [...pol.matchAll(/"(arn:aws:secretsmanager:[^"]+)"/g)].map((m) => m[1]);
    const denied = refs.filter((r) => !allowed.some((a) => arnMatch(a, r)));
    const checked = [`Secrets the task definition references: ${refs.map((r) => r.split(":secret:")[1]).join(", ")}`, `Secrets the execution role may read: ${allowed.map((r) => r.split(":secret:")[1]).join(", ")}`];
    const unknowns = ["Whether orders/stripe-webhook exists. Secrets are not read.", "Key policy and secret resource policy.", ALWAYS];
    if (!denied.length) return { outcome: "NO_SUPPORTED_FINDING", findings: [], unknowns, checked };
    return {
      outcome: "FINDING", unknowns, checked,
      findings: [{
        title: "New worker tasks cannot fetch STRIPE_WEBHOOK_SECRET",
        trigger: "worker_taskdef.tf adds a secret reference",
        mechanism: `ECS reads task secrets with the execution role before the container starts. ${val(snapshot, "taskdef.exec")} may read ${allowed.map((r) => r.split(":secret:")[1]).join(", ")} only. The new reference ${denied.map((r) => r.split(":secret:")[1]).join(", ")} is outside that, so tasks from the new definition fail to start.`,
        citations: [
          { kind: "code", ref: "infra/ecs/worker_taskdef.tf", value: "STRIPE_WEBHOOK_SECRET valueFrom …:secret:orders/stripe-webhook" },
          { kind: "code", ref: "infra/iam/worker_execution.tf", value: `resources = [${allowed.map((r) => `"…${r.split(":secret:")[1]}"`).join(", ")}]` },
          { kind: "infrastructure", ref: "ecs:taskdef worker:17 executionRoleArn", value: val(snapshot, "taskdef.exec"), observedAt: T },
          { kind: "infrastructure", ref: "iam:orders-worker-execution GetSecretValue resources", value: val(snapshot, "exec.policy"), observedAt: T },
        ],
        suggestedFix: "Add the new secret's ARN to the execution role's GetSecretValue statement in the same pull request.",
        affects: ["worker", "exec", "secret"], brokenEdges: [["exec", "secret"]],
      }],
    };
  },
};

export const SCENARIOS: Scenario[] = [connections, iam, network, migration, secret];
export const scenarioById = (id: string) => SCENARIOS.find((s) => s.id === id);

export function filesAt(s: Scenario, v: Variant): Record<string, string> {
  return Object.fromEntries(s.files.map((f) => [f.path, v === "base" ? f.base : v === "head" ? f.head || f.base : f.fix || f.head || f.base]));
}
export function runScenario(id: string, v: Variant): LabResult {
  const s = scenarioById(id);
  if (!s) throw new Error(`Unknown scenario ${id}`);
  return { ...s.evaluate(filesAt(s, v), s.snapshot), engine: ENGINE };
}

/* ───────────── line diff (LCS) ───────────── */
export interface DiffLine { type: "same" | "add" | "del"; text: string; a?: number; b?: number }
export function diffLines(a: string, b: string): DiffLine[] {
  const A = a === "" ? [] : a.split("\n"), B = b === "" ? [] : b.split("\n");
  const dp = Array.from({ length: A.length + 1 }, () => new Array<number>(B.length + 1).fill(0));
  for (let i = A.length - 1; i >= 0; i--) for (let j = B.length - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out: DiffLine[] = []; let i = 0, j = 0;
  while (i < A.length && j < B.length) {
    if (A[i] === B[j]) { out.push({ type: "same", text: A[i], a: i + 1, b: j + 1 }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push({ type: "del", text: A[i], a: i + 1 }); i++; }
    else { out.push({ type: "add", text: B[j], b: j + 1 }); j++; }
  }
  while (i < A.length) { out.push({ type: "del", text: A[i], a: i + 1 }); i++; }
  while (j < B.length) { out.push({ type: "add", text: B[j], b: j + 1 }); j++; }
  return out;
}
