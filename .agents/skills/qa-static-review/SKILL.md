---
name: qa-static-review
description: Review requirements, acceptance criteria, designs, and other test basis artifacts using static testing. Use to find ambiguity, contradictions, omissions, and testability gaps; also supports scoped code or architecture reviews.
---

# Static Testing and Requirements

Produce an evidence-based review of supplied work products. Match the user's scope and format; an ordinary story review does not require a formal inspection.

## Establish the basis

Identify artifact versions, source locations, intended users, applicable rules, and review scope. Preserve requirement IDs; label newly assigned IDs as local. Separate explicit requirements, observed implementation, assumptions, and proposed changes. Current behavior alone does not establish intended behavior.

Ask about missing information that blocks a conclusion while reviewing independent sections. If no basis is accessible, provide a tailored review outline and identify needed inputs; do not invent findings.

## Analyze

- Inspect clarity, consistency, completeness, feasibility, verifiability, and traceability. Consider relevant roles, permissions, constraints, states, errors, interfaces, and measurable quality expectations.
- Model important prose rules with a decision table, state model, or data-domain model. Expose contradictions and missing combinations; label inferred rules rather than silently completing the model.
- For acceptance criteria, identify the starting state, event, observable outcome, and oracle. Label suggested thresholds or new behavior as proposals.
- Apply relevant user, operations, support, developer, and tester perspectives without claiming stakeholder participation.
- For technical artifacts, distinguish manual review from tool-based static analysis. Inspect available analyzer configuration, record executed commands and scope, and triage warnings. A warning is not automatically a defect; a clean scan does not prove runtime correctness.

For a requested formal review, define the type, roles, entry/exit criteria, and records. Track preparation, individual findings, disposition, and corrections without inventing meetings, approvals, or independent reviewers.

## Deliver and check

Adapt [the review template](assets/review.md). Each finding needs a source location, concrete ambiguity or failure scenario, impact, and resolution or question. Distinguish confirmed contradictions, possible defects, questions, and suggestions. Keep impact severity separate from fix priority and consolidate duplicates.

Include derived test conditions and unresolved oracle gaps as a handoff, without creating a full suite unless requested. State what was reviewed, unavailable, and actually executed. Check that proposed corrections preserve business intent and leave unanswered policy decisions visible.

## Knowledge basis

Consult [source mappings](references/sources.md) for terminology or advanced detail relevant to the task. These workflows and templates are practical adaptations, not official ISTQB forms. Use the requested artifact format and location; when none is specified, return a Markdown artifact without changing application code.
