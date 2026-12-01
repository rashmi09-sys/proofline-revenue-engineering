# Founding revenue playbook: days 1 to 90

My proposals, not Proofline's hiring targets. The job description sets none. There are no revenue figures here because the baseline funnel and the length of a sales cycle are unknown to me; the milestone that produces those numbers is in the first thirty days. The live version, with status tracking, is at `/playbook`.

## Days 1 to 30: establish understanding and validate demand

### Master the product and its setup

- Outcome: Can take one repository from GitHub App install to a reviewed pull request, connect a read-only AWS role, and explain every limit without notes.
- Measure: Own test organisation set up end to end; every clinic case reproduced by hand
- Evidence: Recorded walkthrough; notes on each place setup was unclear
- Decision gate: Founder watches the walkthrough and corrects it
- Depends on: none

### Shadow the founder and existing customers

- Outcome: Know why the six named customers bought, in their words.
- Measure: Conversations sat in on or held
- Evidence: Call notes filed against each account
- Decision gate: Enough conversations to state the pattern, or to say there is none yet
- Depends on: Master the product and its setup

### Read the existing acquisition, evaluation and retention data

- Outcome: The four funnel figures exist as measured numbers with definitions the founder agrees with.
- Measure: Registrations, active evaluations, retained organisations, paying customers: each defined and counted
- Evidence: Console analytics exports
- Decision gate: Definitions signed off. In particular, what 'paying' means while subscriptions are not active
- Depends on: none

### Name the strongest segment

- Outcome: A written choice between the thesis segments, with what would change it.
- Measure: Segment decision recorded in the founder decision register
- Evidence: Results of the segment experiment and the customer conversations
- Decision gate: Founder agrees or overrules, in writing
- Depends on: Shadow the founder and existing customers, Read the existing acquisition, evaluation and retention data

### Build customer-specific demonstrations

- Outcome: For each active mission, a walkthrough built on the account's own repository and deployment path.
- Measure: Missions with a prepared demonstration
- Evidence: Lab scenario matched to the account's observed infrastructure
- Decision gate: A staff engineer at the account says the scenario is realistic
- Depends on: Master the product and its setup

### Evaluation and commercial discipline

- Outcome: Every evaluation has written criteria, a decision owner and a date. Every deal has a next step.
- Measure: Evaluations with a decision room; deals with a dated next step
- Evidence: Decision rooms and the commercial desk
- Decision gate: No evaluation starts without criteria
- Depends on: none

### Start acquisition experiments

- Outcome: Three experiments running with a baseline and a threshold set before they start.
- Measure: Experiments in 'running' with a recorded baseline
- Evidence: Experiment register
- Decision gate: Founder approves any outbound message before it is sent
- Depends on: Read the existing acquisition, evaluation and retention data

### Support early evaluations in person

- Outcome: Setup blockers are resolved by me, not passed to engineering, unless they are defects.
- Measure: Blockers resolved without engineering; defects handed over as reproducible cases
- Evidence: Clinic case records
- Decision gate: Engineering confirms the handed-over cases were reproducible
- Depends on: Master the product and its setup

## Days 31 to 60: validate repeatability

### Know which segments and messages produce qualified demand

- Outcome: Experiments concluded with a double-down, modify or stop call on each.
- Measure: Experiments concluded against their thresholds
- Evidence: Experiment results with sample sizes
- Decision gate: Stop anything below threshold; do not rescue it with a new metric
- Depends on: Start acquisition experiments

### Improve evaluation conversion

- Outcome: Know where evaluations stall and have removed the commonest cause.
- Measure: Share of evaluations ending in an explicit decision; commonest stall reason
- Evidence: Decision room outcomes
- Decision gate: If most stalls trace to one product limit, that becomes a founder decision, not a sales problem
- Depends on: Evaluation and commercial discipline

### Document technical and security objections

- Outcome: A reviewed answer for every recurring objection, each tied to a source.
- Measure: Objections with a sourced answer; open security questions closed
- Evidence: Trust center register
- Decision gate: No answer goes to a customer that the founder has not seen
- Depends on: none

### Remove recurring onboarding barriers

- Outcome: The top onboarding frictions are fixed in the product or the documentation.
- Measure: Feedback clusters moved to planned or shipped
- Evidence: Feedback loop
- Decision gate: Engineering agrees the priority
- Depends on: Support early evaluations in person

### Close where the customer is ready

- Outcome: Agreements signed only where criteria passed and a buyer is aligned.
- Measure: Signed agreements; lost deals with a recorded reason
- Evidence: Commercial desk
- Decision gate: Depends on how customers can pay. No revenue figure is promised without that and a known sales-cycle length
- Depends on: Read the existing acquisition, evaluation and retention data, Improve evaluation conversion

### Write the sales and onboarding playbooks

- Outcome: Someone else could run a discovery call, an evaluation and an onboarding from the written playbook.
- Measure: Playbooks written and used once by someone other than me
- Evidence: The documents
- Decision gate: The founder runs one call from the playbook
- Depends on: Know which segments and messages produce qualified demand, Improve evaluation conversion

### Ship commercially relevant improvements with engineering

- Outcome: At least one change in the product that came from customer evidence.
- Measure: Merged pull requests linked to a feedback cluster
- Evidence: Linked pull requests
- Decision gate: Each has a customer who can confirm it helped
- Depends on: Remove recurring onboarding barriers

## Days 61 to 90: build the foundation for scale

### Make the forecast accurate

- Outcome: Forecast error measured and shrinking.
- Measure: Forecast against actual for the previous 30 days
- Evidence: Commercial desk history
- Decision gate: If error is large, forecast fewer deals, not more optimistically
- Depends on: Close where the customer is ready

### Establish repeatable acquisition channels

- Outcome: Two channels that produce qualified conversations month after month.
- Measure: Channels with two consecutive months above threshold
- Evidence: Experiment register
- Decision gate: Channels below threshold are stopped
- Depends on: Know which segments and messages produce qualified demand

### Strengthen retention and expansion

- Outcome: Adoption is tracked per customer and declines are caught by rule.
- Measure: Customers with a current adoption record; interventions made
- Evidence: Adoption workspace
- Decision gate: Retained organisations reported separately from paying ones
- Depends on: none

### Validate packaging

- Outcome: Evidence on which plan boundaries customers actually buy across.
- Measure: Packaging experiments approved, run and concluded
- Evidence: Commercial desk and decision register
- Decision gate: Every packaging change is the founder's decision
- Depends on: Close where the customer is ready

### Identify operational bottlenecks

- Outcome: Know what limits growth next: lead flow, evaluation capacity, or product coverage.
- Measure: Bottleneck named with evidence
- Evidence: Mission control history
- Decision gate: Founder agrees which one to fund
- Depends on: none

### Propose a hire only if demand justifies it

- Outcome: A hiring proposal, or a written decision not to hire yet.
- Measure: Recurring qualified demand above what one person can serve
- Evidence: Pipeline and evaluation load over 60 days
- Decision gate: No hire on a single good month
- Depends on: Establish repeatable acquisition channels, Identify operational bottlenecks
