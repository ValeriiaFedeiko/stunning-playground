---
name: qa-test-plan
description: Create or review a test plan for a release, project, iteration, or test level, including coverage, resources, estimates, schedule, criteria, and reporting. Use for coordinating delivery rather than detailed case authoring.
---

# Test Planning

Produce an actionable plan for the stated scope. Reuse existing formats, strategy, and test assets. A short iteration may need only a compact plan; a separate strategy document is not a prerequisite.

## Establish scope

Identify the delivery unit, test objects, basis versions, goals, risks, deadlines, people, environment, and dependencies. Inspect relevant repository configuration when available rather than assuming tools or browser support. Separate verified capabilities from proposals.

Define included and excluded behavior with reasons and consequences. Map priority risks and requirements to planned testing. Reference strategy and explain deviations; absent a strategy, state the proposed approach within the plan. Strategy may be embedded in a plan, so avoid duplicate documents.

## Build a feasible plan

Specify appropriate static/dynamic activities, levels/types, regression and confirmation testing, data, environments, tools, and deliverables. Assign roles unless names are supplied. Record dependencies and readiness evidence.

Estimate setup, design, data preparation, execution, investigation, retesting, reporting, and contingency where relevant. Show basis, assumptions, range, and capacity. Separate effort from elapsed duration. Do not invent dates, staffing commitments, or historical productivity; use relative milestones and explicitly proposed values.

Sequence by dependencies, risk, and feedback value. If scope exceeds capacity, present scope/time/resource alternatives with remaining risks rather than hiding the mismatch.

Define measurable entry and exit criteria with evidence and an evaluator. Include suspension/resumption conditions where relevant. Mark unagreed thresholds as proposed. A completion recommendation exposes unmet criteria and remaining risks, with a decision owner; it does not authorize release.

Define how progress, blockers, defects, coverage, and risk reports change the plan. Specify audience, cadence, and metric denominators. Include proportionate completion records and testware handoff.

## Deliver and review

Adapt [the plan template](assets/test-plan.md). Each scoped activity needs resources, prerequisites, a deliverable, and a completion basis. Surface unresolved decisions and verify consistency between scope, schedule, and capacity. Mark Draft unless approval is evidenced, and do not imply planned tests were run.

## Knowledge basis

Consult [source mappings](references/sources.md) for terminology or advanced detail relevant to the task. These workflows and templates are practical adaptations, not official ISTQB forms. Use the requested artifact format and location; when none is specified, return a Markdown artifact without changing application code.
