import type { EnvId } from "./types";
export interface TourStep { title: string; say: string; href: string; env: EnvId }
/** The founder walkthrough. Every stop shows researched or measured work; nothing is simulated. */
export const TOUR: TourStep[] = [
  { title: "Seven companies Proofline can sell to today", say: "Each was read from its public repository and commit history. Open one: why, why now, who decides, the evaluation plan and a draft message. Fifteen more are parked as future market, with what would unlock them.", href: "/opportunities?o=fleetdm-fleet", env: "live" },
  { title: "Qualified by what they actually run", say: "Fleet runs ECS on AWS with Terraform applied from CI: Proofline's documented path. EKS companies are marked blocked, with the reason.", href: "/discover?c=fleetdm-fleet", env: "live" },
  { title: "Prepared, not sent", say: "Each account has a draft built from its repository and questions only it can answer. Nothing has been sent and nobody has been contacted.", href: "/engage", env: "live" },
  { title: "A fair benchmark on real defects", say: "Seven merged changes that maintainers later fixed. Proofline and CodeRabbit ran on the same pull requests; the maintainers' fix is the answer key. All 71 findings are audited, with the verdicts marked AI-assisted.", href: "/prove", env: "live" },
  { title: "Measured results only", say: "This stays empty until a real side-by-side export is imported. It counts what each reviewer found and what the team fixed.", href: "/prove/compare", env: "live" },
  { title: "From evidence to a paid plan", say: "For each opportunity: the trial, the criteria, and the list-price plan sized on active authors. Anything off the price list waits for you.", href: "/convert", env: "live" },
  { title: "What I need from you", say: "The decisions only the founder can make, each with a recommendation.", href: "/founder", env: "live" },
];
