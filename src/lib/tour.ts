import type { EnvId } from "./types";
export interface TourStep { title: string; say: string; href: string; env: EnvId }
/** The founder walkthrough: acquire, evaluate, convert, expand. Seven stops, about three minutes. */
export const TOUR: TourStep[] = [
  { title: "Acquire: choose accounts from evidence", say: "Fleet, read from its public repository: ECS on AWS, Terraform applied from CI. That is Proofline's documented path. Any repository pasted into the command bar is qualified the same way.", href: "/discover?c=fleetdm-fleet", env: "live" },
  { title: "Engage: arrive knowing their infrastructure", say: "Each account becomes tasks: who to reach, a draft built from what the repository shows, questions only they can answer. Nothing is sent; nobody has been looked up.", href: "/engage", env: "live" },
  { title: "Evaluate: show the failure they fear", say: "Press Run evaluation. A scaling change meets a database connection limit. A local simulator, stamped as one: a way to open the technical conversation, not a Proofline result.", href: "/prove/lab?s=connections", env: "live" },
  { title: "Prove: against the reviewer they already pay for", say: "Both reviewers on the same pull requests; the customer imports what each found and what their team fixed. This example is simulated and says so. Live stays empty until real results are imported.", href: "/prove/compare", env: "demo" },
  { title: "Convert: their numbers, your list prices", say: "The case uses the customer's own figures and the published prices. Anything off the price list waits for your approval.", href: "/desk?d=deal-sim-orders", env: "demo" },
  { title: "Expand: see who is going quiet", say: "Registered, evaluating, retained and paying are counted separately, never summed. Each flag has a written rule, so a quiet account gets a call before its free month ends.", href: "/adoption", env: "demo" },
  { title: "What I need from you", say: "Every blocker becomes a decision with a recommendation: approve, defer or reject. That is the weekly rhythm I am proposing.", href: "/founder", env: "demo" },
];
