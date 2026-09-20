---
name: qa-test-strategy
description: Create or evaluate an organizational, product, or project test strategy explaining risk-driven choices, levels, techniques, automation, and quality evidence. Use for testing approach and tradeoffs rather than a release execution schedule.
---

# Test Strategy

Explain how testing supplies evidence for quality decisions. Determine whether the scope is organizational, product, project, or a test level/type; do not silently broaden it.

## Ground decisions

Read business goals, quality priorities, architecture, lifecycle, policies, risks, and current capabilities. Distinguish current practice from intended changes. Identify missing evidence and decision owners without inventing policies or regulations.

Derive measurable objectives from stakeholder needs. For each major risk or objective, justify a mix of review/static analysis, levels, quality types, design techniques, exploration, and regression. State what each choice detects and the important gaps it leaves.

Allocate checks to the lowest suitable level preserving the investigated behavior; retain integration/end-to-end evidence where interactions matter. Do not prescribe fixed pyramid percentages. Select automation for useful repeatability and feedback while considering oracle stability, maintenance, data control, and cost. Retain human judgment where it adds useful evidence.

Specify principles for environments, representative data, external dependencies, observability, configuration coverage, and isolation. Explain confidence limits of mocks and nonrepresentative environments. Address relevant non-functional risks with methods and measurement conditions, without automatically adding every quality type.

## Govern and evolve

Define team ownership, necessary independence, defect triage, evidence retention, and exception handling proportionate to context. Explain how coverage and remaining risk inform release decisions. Define metrics and denominators; raw case counts or pass percentages alone are inadequate quality gates.

Include adoption priorities, capability needs, costs, and review triggers. Compare realistic alternatives for consequential choices and explain tradeoffs. Label targets and commitments that need stakeholder decisions.

Keep release-specific sequencing and assignments in a plan when one exists. A project strategy can be a section of that plan; the distinction is a working convention, not a universal document rule. Do not require all testing artifacts for a small task.

## Deliver and validate

Adapt [the strategy template](assets/test-strategy.md). Each major objective needs an approach, evidence, ownership, and acknowledged limitations. Remove tool-first decisions unsupported by product needs. State unresolved tradeoffs and pending approval.

This workflow supports organizational strategy drafting but does not claim exhaustive Expert-level management coverage or standards compliance.

## Knowledge basis

Consult [source mappings](references/sources.md) for terminology or advanced detail relevant to the task. These workflows and templates are practical adaptations, not official ISTQB forms. Use the requested artifact format and location; when none is specified, return a Markdown artifact without changing application code.
