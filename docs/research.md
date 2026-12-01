# Research: what Proofline's own pages say

Read on 1 December 2026 from the sources listed at `/sources` and in `src/lib/sources.ts`. Paraphrased; follow the links for the originals.

## The company

- A deployment assurance company. Headline: "Production is part of the review." (about)
- Principles: the environment is an input; findings carry their reasoning; reviews are pinned to an exact commit and a recorded snapshot; gaps are visible; adoption is staged, starting in shadow mode; advisory by default; read-only access. (about)
- Founder Mohsen Azimi, Berlin. Early stage, a small group of design partners who start with a shadow run and take part free. (about)
- An engagement starts with one repository, one environment and one deployment path, set up together with the founder. (about)

## What is available, and what is not

- **Change checks are available today.** Deploy verification, investigations and scheduled scans are on the roadmap and not available to new workspaces. (how-it-works, and each product page)
- **AWS environment reviews are currently off**, so a correctly connected AWS environment shows Not checked. (GitHub and AWS guide)
- The CodeRabbit comparison says the free month does not include deployment-environment checks, which are unavailable to new workspaces, and that paid workspace plans are not yet available.
- Kian does not yet collect inventory for customer Google Cloud projects. EKS cluster workloads are not read yet.
- The pricing page lists BYOK (0), Starter (150 a month, 125 annual), Team (750, 650) and Business (2,500, 2,300), and says workspace subscriptions are not active yet and allowances are proposed. Credits are bought through Stripe.

**This is the central commercial fact.** The mission and the differentiation are production-aware review. What a new customer can use is exact-commit code review, in a field of nineteen named alternatives. The thesis, the missions and the founder decisions are all built around that gap.

## Who buys

- Stated fit: cloud-native companies of roughly 20 to 150 engineers, strongest with GitHub, AWS, several production services and an owner for infrastructure. (about)
- Named customers: ARC Intelligence, Argon AI, Arctic Health, thirdface, Codemod, Events in Minutes. Their pages give one line each: no stack, size, use or quote.
- The stated fit and the named customers do not obviously describe the same companies. That is a question for the founder, not a conclusion.

## How five people judge it

| Lens | Judges |
|---|---|
| Staff engineer | Whether findings are correct, specific and low-noise |
| Platform engineer | Setup effort, what the role reads, fit with the pipeline |
| CTO | Release confidence, time lost to failed deploys, tool overlap |
| VP Engineering | Availability targets, incident load, predictable cost |
| Security reviewer | Exactly what is read, where it goes, what is stored |

These are my reading of the job description's "champions, engineering VPs and security reviewers evaluate the same product differently". They drive the lens on each mission and the three criteria groups in each room.

## Security facts used in the trust center

GitHub App reads and writes; AWS role with explicit read actions and a connection-specific external ID, 15-minute credentials, not stored; no secret values, SSM parameters, KMS decryption, S3 objects or image layers; Google and Azure access patterns; control plane, world model and sandbox VMs hosted on Google Cloud; review data goes to Vertex AI, OpenAI, Microsoft Foundry or TypeSafe AI unless a customer key is used; transcript retention 0 to 30 days; append-only reviews; audit log. **Not stated:** hosting region, any certification, retention for account data, BYOK data terms.

## Design language, measured in a browser

| Element | Observed on proofline.sh | Used here |
|---|---|---|
| Page, surface, quiet | `#f8f7f5`, `#ffffff`, `#eeece9` | Same |
| Ink, muted, hairline | `#27272c`, `#626168`, `#dcd9d5` | Same |
| Accent, link green, lime, risk | `#0c3b26`, `#1b6b45`, `#b8d545`, `#ac422f` | Same |
| Type | Schibsted Grotesk 600 for headings, Geist for text, Geist Mono for evidence | Same families at application density |
| Evidence diagrams | Monospace node labels, 1 px hairline boxes with 5 px radius, green connectors about 1.4 px, red dashed lines for a broken path, hatching for a shortfall | Dependency map, capacity bar, trust diagram |
| Diff | Line numbers, tinted red and green rows, monospace | Diff viewer |
| Finding | Red dot, sentence-case title, available against needed | Finding panel |

The components are original: a statement-plus-basis row as the unit of evidence, basis dots, live and demo environments. Version 3's console architecture is described under "Added in version 3". No Proofline logo or artwork is used, and the sidebar states that this is unofficial candidate work.

## Added in version 3

**Competitive positioning, as Proofline's own comparison pages put it.** These are Proofline's descriptions of other products, not my assessment.

- CodeAnt AI adds cloud misconfiguration, attack-path and runtime security analysis. The page concedes that infrastructure context is not exclusive to Proofline. (compare/codeant)
- Greptile runs relevant code in a sandbox and attaches logs; Proofline's argument is that a sandbox pass says nothing about production configuration. (compare/greptile)
- GitHub Copilot code review takes custom instructions, agent skills and MCP servers. (compare/github-copilot)
- Claude Code Review uses several agents and a verification step before publishing. (compare/claude-code)
- The distinguishing claim, a finding that cites a recorded snapshot of the deploy target, is the one capability a new workspace cannot use today. The positioning matrix on the thesis page shows this as two Proofline rows.

**The founder's own argument** (essay, November 2026): the objection he hears is "we already run a review command in our coding agent"; his answer is the last 20% (accepted-risk memory, telling a one-off worker from a fleet), and control over models and spend. He states that environment checks are disabled while Kian rolls out, and suggests trialling beside the usual review through a second push.

**Integration surface.** GitHub Actions page: deployment gates, apply confirmation from run logs. Python SDK: sync and async clients, iterators, `wait_for_review`, typed refusal reasons such as `NO_LINKED_ENVIRONMENT`. MCP server: results wrapped as untrusted text; a pending or unavailable check never establishes safety. Session Recorder: local-first, with stated redaction limits. Skills repository: plugins for coding agents.

**Proofline's console**, seen on the product pages: a left sidebar with a workspace switcher and search, a breadcrumb, a title with tabs, a right rail with a near-black primary button, severity labels, cited code lines on a warm highlight. Version 3 takes its architecture from that: sidebar, command palette, tabs, drawers, one dark primary action, warm citation rows. Components and layout are original; no Proofline logo or artwork is used.

**Social.** X profile @prooflinedev: 10 posts and 13 followers on 1 December 2026. The posts did not render without signing in.

## Not read

LinkedIn, the YouTube channel, the text of posts on X, fourteen of the nineteen comparison pages (index only), and blog posts other than the founder essays and the index.
