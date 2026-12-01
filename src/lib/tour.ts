import type { EnvId } from "./types";
export interface TourStep { title: string; say: string; href: string; env: EnvId }
/** The default guided walkthrough: one customer journey, about three minutes. */
export const TOUR: TourStep[] = [
  { title: "Find a relevant company from verified evidence", say: "Fleet's public repository, read at a recorded commit: six ECS services and Terraform applied from a GitHub Actions workflow. Every line links to its source.", href: "/missions/fleetdm-fleet", env: "live" },
  { title: "Explain its plausible deployment problem", say: "Potential risks are marked as inferred and kept apart from incidents, of which none are verified. Terraform volume alone is not treated as intent to buy.", href: "/missions/fleetdm-fleet#risks", env: "live" },
  { title: "Map technical and buying stakeholders", say: "Five lenses, five different sets of questions. No names: nobody has been looked up.", href: "/missions/fleetdm-fleet#committee", env: "live" },
  { title: "Set evaluation success criteria", say: "A draft decision room: technical, security and business criteria, all unverified, nothing agreed with the customer yet.", href: "/rooms/room-fleetdm-fleet", env: "live" },
  { title: "Demonstrate a realistic failure in a controlled environment", say: "Press Run evaluation. A scaling change meets a database connection limit. This is a local simulator on a fixture, and says so.", href: "/lab?s=connections", env: "live" },
  { title: "Explain the evidence and the business impact", say: "Each citation is a code line or a recorded fact with a time. Then apply the proposed fix and rerun: the outcome changes, and the unknowns remain listed.", href: "/lab?s=connections#explain", env: "live" },
  { title: "Resolve a setup blocker", say: "The CI check cannot sign in. Tick the fix, retest, and the output changes. The next case down is a documented product limit, handled differently.", href: "/clinic?c=ci-oidc", env: "live" },
  { title: "Generate the evaluation report", say: "Demo environment, simulated account. The report separates what was demonstrated from what is unresolved; one criterion is blocked and stays blocked.", href: "/rooms/room-sim-orders#report", env: "demo" },
  { title: "Build the commercial case", say: "The customer's own figures, list prices from the pricing page, and a packaging request that waits for the founder.", href: "/desk?d=deal-sim-orders", env: "demo" },
  { title: "Establish the adoption plan", say: "Nine stages, and rules that explain every friction flag. Registered, evaluating, retained and paying are counted separately.", href: "/adoption", env: "demo" },
  { title: "Feed a recurring problem into product priorities", say: "The blocked criterion joins documented evidence in one cluster, with a generated engineering issue.", href: "/loop?c=c-env", env: "demo" },
];
