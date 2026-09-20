---
name: qa-risk-analysis
description: Analyze software product quality risks and testing delivery risks, build a prioritized risk register, and connect risks to test effort and residual-risk decisions. Use for risk-based testing rather than general financial or enterprise risk advice.
---

# Testing Risk Analysis

Create a decision-useful risk register for the requested product, change, or release. Preserve an existing organizational scale and register where available.

## Identify and assess

Read available requirements, architecture, changes, incidents, usage, and delivery constraints. State represented and missing stakeholder perspectives without claiming a workshop occurred.

Express each risk as cause or condition, possible failure event, and consequence. Separate product risks (quality failures) from project risks (constraints on delivery or testing). Known defects are current issues that may inform a risk; distinguish observations from possible future effects.

Assess likelihood and impact independently, with evidence and uncertainty. Define scales and combination rules before ranking. If none exist, propose a small qualitative matrix or explicitly provisional ordinal model. Scores prioritize work; they are not empirical probabilities or expected losses. Unknown likelihood is not automatically low.

Consider product-specific changes, interfaces, permissions, data loss, recovery, and relevant quality attributes. Handle high-consequence risks explicitly even when combined scores tie. Explain uncertainty or disagreement rather than manufacturing precision.

## Connect risks to actions

Map material product risks to test conditions, level/type, technique, data/environment needs, and depth/order. Tie effort to the failure being investigated. Address project risks through contingencies, dependencies, or scope alternatives; cases cannot remove staffing constraints.

Separate existing controls from proposals. Identify an owner or unassigned, evidence needed to judge effectiveness, and review triggers. Residual risk reflects control effectiveness and test evidence; a proposed mitigation alone does not lower the current rating. Label forecasts. Record acceptance only when the responsible authority actually decided it.

## Deliver and check

Adapt [the register template](assets/risk-register.md). Summarize priority decisions and consequences of deferred coverage. Preserve IDs for plans and cases. Check rating consistency, actionability, and visible uncertainty. Passing tests do not eliminate risk. Scales and thresholds proposed here are local conventions, not ISTQB-prescribed scoring.

## Knowledge basis

Consult [source mappings](references/sources.md) for terminology or advanced detail relevant to the task. These workflows and templates are practical adaptations, not official ISTQB forms. Use the requested artifact format and location; when none is specified, return a Markdown artifact without changing application code.
