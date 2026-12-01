# What I read about Proofline

All pages read on 29 November 2026. Where a page was silent, this says so.

## Product

- A "production agent" for AWS, Google Cloud and Azure: checks code changes, verifies deployments, investigates production alarms, and attaches evidence. (proofline.sh)
- **Change checks**: reviews a pull request at its exact commit and, where the runtime model serves environment checks, against the target environment. A finding names the trigger and failure mechanism, cites lines and infrastructure facts, and suggests a fix. (product/change-checks)
- **Deploy verification, investigations, scheduled scans**: described on the home page. The how-it-works page says change checks are available now and the other three are on the roadmap. The two pages may be out of step; worth confirming.
- **Kian**, the runtime model: reads selected AWS accounts and regions through connected roles; collects inventory for enrolled Azure subscriptions; does not yet collect inventory for Google Cloud customer projects.
- Limits it states itself: read-only access; never merges or changes infrastructure; advisory unless an administrator sets a gate; does not replace tests or staging; no findings does not mean a deployment will succeed; keeps no telemetry store.
- Integrations listed: AWS, Google Cloud, Azure, Vercel; GitHub, GitHub Actions, GitHub Issues; Terraform, OpenTofu; Sentry, Slack; Cursor, Devin.

## Customer and company

- Stated fit: cloud-native software companies of roughly 20 to 150 engineers with frequent releases; strongest where a team uses GitHub and AWS, runs several production services and has someone responsible for infrastructure. (about)
- Founder: Mohsen Azimi, Berlin. Early stage, a small group of design partners who start with a shadow run free of charge. Funding not stated.
- Six named customers, no usage data or quotes. (customers)

## Pricing

BYOK 0 USD; Starter 150; Team 750; Business 2,500 a month; Enterprise custom. Flat rate, unlimited people. One free calendar month of hosted review for new organisations, no card or cloud connection needed. The page states that workspace subscriptions are not active yet. (pricing)

## Developer surface

Open source: CLI (Rust), MCP server, TypeScript and Python SDKs, agent skills, a Chrome session recorder, and yek. The CLI repository contains `openapi.public.json`: a REST API under `/api/v1/organizations/{org_id}/…` with scoped bearer tokens, including review listings and exports of reviews, findings, finding outcomes, finding validations and spend. The customer-success measures in this app are limited to those.

## The role

Posted 25 October 2026. Twelve responsibilities, six requirements, four qualitative success measures, no numeric targets or dates. Application is by a feature pull request to an open source repository. Full mapping in `jd-feature-mapping.md`.

## Design tokens measured from proofline.sh

| Token | Value |
|---|---|
| Page background | `#f8f7f5` |
| Surface / quiet surface | `#ffffff` / `#eeece9` |
| Text / muted text | `#27272c` / `#626168` |
| Hairline | `#dcd9d5` |
| Accent (buttons) | `#0c3b26` |
| Link green | `#1b6b45` |
| Lime highlight | `#b8d545` |
| Risk red | `#ac422f` |
| Headings | Schibsted Grotesk, weight 600, tracking about -0.02em; h1 55 px, h2 39 px, h3 19 px |
| Body | Geist, 16 to 18 px on the marketing site |
| Evidence and labels | Geist Mono, 13 px |
| Buttons | 5 to 6 px radius, weight 550, solid accent with white text |
| Panels | 10 px radius, hairline borders, no shadows |
| Diagram language | Monospace labels, thin green connectors, red dashed lines and hatching for risk |

Applied here at application density (14 px body). The hatching is reused for "simulated" and the red dashed outline for "inferred".
