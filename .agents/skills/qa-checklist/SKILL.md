---
name: qa-checklist
description: Create or improve concise testing and review checklists from requirements, risks, and defect history. Use for smoke, regression, exploratory, acceptance, or static-review checklists rather than detailed step-by-step test cases.
---

# Testing Checklists

Build a compact set of independently assessable checks. Determine whether it supports software execution or static artifact review; their evidence requirements differ.

## Derive checks

Identify the feature or artifact, version, audience, purpose, configurations, and available time. Read relevant requirements, risks, and existing checks. Preserve IDs on updates and identify obsolete checks with reasons.

Group by useful boundaries such as user journey, role, data lifecycle, integration, or quality characteristic. Prioritize high-consequence failures and changed behavior. Include relevant positive, negative, boundary, recovery, and permission checks without importing a generic product-agnostic catalog.

Each item needs a condition and observable success criterion or review question. Split independently failing outcomes. Replace vague items such as "check security" with a role, operation, and expected restriction. Missing accepted oracles become clarification items, not invented expected results.

Include prerequisites only where needed to interpret a check. When reproduction needs substantial steps, reference a test case or propose one separately rather than burying a procedure in a checklist.

For exploration, leave room to vary data and paths and record discoveries. A checklist does not establish exhaustive coverage. For regression, incorporate demonstrated escaped defects and retire stale checks with a reason.

## Output and quality review

Adapt [the checklist template](assets/checklist.md). Include stable IDs, priority rationale, source/risk links, and execution fields where requested. New items start Not run. Pass/Fail requires execution evidence; Blocked identifies a preventing dependency; N/A needs an applicability reason. For static review, record artifact evidence instead of claiming software execution.

Map each scoped requirement or risk to a check or an explicit gap. Distinguish coverage of listed conditions from all possible behavior. Report time-driven omissions, consolidate duplicates, and ensure readers can judge results without guessing business rules. Creating a checklist does not execute it.

## Knowledge basis

Consult [source mappings](references/sources.md) for terminology or advanced detail relevant to the task. These workflows and templates are practical adaptations, not official ISTQB forms. Use the requested artifact format and location; when none is specified, return a Markdown artifact without changing application code.
