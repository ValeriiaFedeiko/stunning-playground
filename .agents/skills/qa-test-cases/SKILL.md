---
name: qa-test-cases
description: Design or review traceable manual or automation-ready test case specifications from requirements and risks. Use for data, steps, expected results, and technique-based coverage; executable automation implementation is a separate task.
---

# Test Case Design

Create cases another tester can execute and judge. Respect the requested format and granularity, including high-level scenarios or detailed procedures. A specification request does not imply automation implementation.

## Establish expectations

Read the basis, risks, existing cases, and supported environments. Retain source IDs. Identify an oracle for each expectation: accepted requirements, approved models, contracts, or another authoritative basis. Record conflicting sources and unresolved expectations; implementation alone does not define correctness.

Derive conditions before steps. Select techniques for actual failure risks. For structured domains, combinations, or workflows, read [design guidance](references/design.md) and expose the model and coverage criterion. Do not claim a technique merely because cases resemble it.

## Specify cases

Adapt [the case template](assets/test-case.md). Include stable ID, objective, source/risk links, priority rationale, prerequisites, data, actions, observable expectations, and cleanup when relevant. Avoid undocumented dependencies on earlier tests.

Include relevant successful, invalid, boundary, denied-access, failure/recovery, and repeated-operation scenarios. Define what remains unchanged after rejection as well as the visible response. Use synthetic data; describe required roles without inventing credentials or endpoints.

Make types, units, precision, clocks/time zones, and configuration explicit when they affect results. Quality-attribute cases need a measurement method, workload, observation point, and accepted threshold. Mark missing thresholds as decisions needed.

Keep expected outcomes separate from actual results. New cases start Not run. A missing oracle leaves the design Draft; it must not be represented as ready for unambiguous execution.

## Validate the design

Walk through setup, steps, observations, and cleanup. Ensure prerequisites can produce the initial state. Remove duplicate coverage unless configurations or risks justify it. Map requirements and model elements to case IDs, including infeasible or uncovered elements with reasons.

For percentages, give numerator, denominator, and exclusions. Designed coverage is not executed coverage or proof of defect absence. State unresolved information and automation suitability without claiming execution.

## Knowledge basis

Consult [source mappings](references/sources.md) for terminology or advanced detail relevant to the task. These workflows and templates are practical adaptations, not official ISTQB forms. Use the requested artifact format and location; when none is specified, return a Markdown artifact without changing application code.
