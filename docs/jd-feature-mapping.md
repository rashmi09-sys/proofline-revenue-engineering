# Job description to feature

Source: https://proofline.sh/careers/founding-gtm-lead/ (posted 25 October 2026, read 29 November 2026).

| The role asks for | In this application | Where | State |
|---|---|---|---|
| Find teams with a concrete deployment problem; learn their services, release process, recent failures, review tools and who owns the buying decision | Account discovery from public repositories, with an account workspace that separates observed evidence from inferred pain and lists the buying roles still to find | `/discovery` | Partly |
| Build and manage the pipeline; record the problem, stakeholders, next step and why deals advance or stall | Nine-stage pipeline with notes, activity history, owners, next steps, due dates and automatic risk flags | `/pipeline` | Built |
| Run targeted outreach and consistent follow-up | Outreach studio: seven message types composed from account evidence, approval queue, sending disabled | `/outreach` | Built |
| Run evaluations against agreed success criteria, using a representative repository and deployment path | Evaluation engine: inspect a repository's infrastructure changes, derive criteria, track readiness, produce a customer-facing plan | `/evaluations` | Built |
| Own negotiation and closing; tie the agreement to the customer's adoption plan | Plan and value on each deal from the published price list; success criteria carry from evaluation into the customer record | `/pipeline` | Partly |
| Stay responsible after signing: onboarding barriers, why usage grows or stalls, expansion | Customer page: onboarding checklist, time to first value, repository adoption, health score, renewal risk, expansion | `/customers` | Built |
| Feed customer evidence into positioning and product prioritisation | Feedback log on customers, rolled up in the founder brief with product observations | `/brief` | Built |
| Follow a change from a pull request through Terraform to the affected cloud service | Evaluation engine reads real diffs and maps each change to the failure types Proofline documents | `/evaluations` | Partly |
| Ship features and integrations with AI coding tools, Git, the terminal, APIs and SDKs | This application, plus PR #75 on the Proofline CLI. A read-only client for Proofline's public API is included | `/transparency` | Built |
| Explain access requirements, data flow and product limits accurately | Objection handling on each account, restricted to what Proofline states publicly, with the source page linked | `/discovery` | Built |
| Funnel measurement reporting registrations, active evaluations, retained organisations and paying customers as distinct figures | Four separate funnel figures on the command center, never summed | `/` | Built |
| A qualified, transparent pipeline with clear next steps | Every deal shows its next step and due date; missing or overdue steps are flagged | `/pipeline?filter=risk` | Built |
| Experience building a repeatable sales process | First 30 days: fifteen milestones with owners, dependencies and measures, each tied to a line of the job description | `/plan` | Built |

## Where the application stops short

- **Learning their services, release process, recent failures and review tools** needs conversations. Public repositories show what Terraform exists and how often it changes, not how a company deploys or what broke.
- **Who owns the buying decision** is empty for every account. No people were looked up.
- **Negotiation and closing** is represented by plan, value and stage on a deal. There is no quote or order-form workflow.
- **Following a change through to the affected cloud service** stops at the diff. Without a connected environment there is nothing to follow it into, which is the gap Proofline itself fills.
