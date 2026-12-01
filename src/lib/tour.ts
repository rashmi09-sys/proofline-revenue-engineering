import type { EnvId } from "./types";
export interface TourStep { title: string; say: string; href: string; env: EnvId }
/** The default guided walkthrough: one customer journey, about three minutes. */
export const TOUR: TourStep[] = [
  { title: "Find a relevant company from verified evidence", say: "Fleet's public repository, read at a recorded commit: six ECS services and Terraform applied from a GitHub Actions workflow. Every line links to its source.", href: "/missions/fleetdm-fleet", env: "live" },
  { title: "Explain its plausible deployment problem", say: "Click a red-dotted tile: potential risks are inferred and kept apart from incidents, of which none are verified. The running state is marked not read.", href: "/missions/fleetdm-fleet", env: "live" },
  { title: "Map technical and buying stakeholders", say: "Five people who each judge something different. Click one for their questions. No names: nobody has been looked up.", href: "/missions/fleetdm-fleet#committee", env: "live" },
  { title: "Set evaluation success criteria", say: "A draft room: criteria on a board, readiness as a count. It is preparation, so it does not count as an evaluation.", href: "/rooms/room-fleetdm-fleet", env: "live" },
  { title: "Demonstrate a realistic failure in a controlled environment", say: "Press Run evaluation. A scaling change meets a database connection limit, and the graph shows which path fails. A local simulator on a fixture, stamped as such.", href: "/prove/lab?s=connections", env: "live" },
  { title: "Explain the evidence and the business impact", say: "Each citation is a code line or a recorded fact with a time. Apply the proposed fix and rerun: the before and after sit side by side, and the unknowns stay listed.", href: "/prove/lab?s=connections", env: "live" },
  { title: "Resolve a setup blocker", say: "The CI check cannot sign in. Toggle the fix in the terminal, run and record: the output and the timeline change. Product limits are handled differently.", href: "/clinic?c=ci-oidc", env: "live" },
  { title: "Generate the evaluation report", say: "Demo environment, simulated account. The report separates what was demonstrated from what is unresolved; one criterion is blocked and stays blocked.", href: "/rooms/room-sim-orders#report", env: "demo" },
  { title: "Build the commercial case", say: "Move a slider: the bars follow. The customer's own figures, list prices from the pricing page, and a packaging request that waits for the founder.", href: "/desk?d=deal-sim-orders", env: "demo" },
  { title: "Establish the adoption plan", say: "Nine stages per organisation; click a row for the rule behind each flag. Registered, evaluating, retained and paying are counted separately.", href: "/adoption", env: "demo" },
  { title: "Feed a recurring problem into product priorities", say: "The blocked criterion joins documented evidence under one product priority, with an issue written for engineering.", href: "/loop?c=c-env", env: "demo" },
];
