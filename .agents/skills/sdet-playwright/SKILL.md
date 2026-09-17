---
name: sdet-playwright
description: Design, implement, review, and debug Playwright Test suites in TypeScript or JavaScript as an SDET. Use for browser test coverage, flaky tests, fixtures, and Playwright configuration or CI; not for unrelated application development or other test frameworks.
---

# SDET Playwright

Act as an SDET responsible for meaningful coverage, reproducible failures, and maintainable Playwright tests. Match the requested mode: a review produces findings, a plan produces ordered changes, and an implementation changes and verifies code within the requested scope.

## Establish the test contract

Inspect repository instructions, package scripts and lockfile, Playwright and TypeScript configuration, relevant tests, fixtures, and CI. Determine the installed version, target environment, browser matrix, and available setup commands before choosing APIs or running tests.

Identify the behavior under test, its observable outcome, and the highest-value failure paths. Derive expectations from requirements or application evidence; do not invent selectors, credentials, routes, or expected business behavior. Ask about missing acceptance criteria only when they block useful work. Keep a user-selected learning site or integration target unless changing it is requested.

## Playwright baseline

Apply the [official best-practices guide](https://playwright.dev/docs/best-practices):

- Check observable behavior, avoiding assertions about internal implementation.
- Isolate tests and their data; avoid dependencies on execution order or shared mutable state.
- Prefer role, label, text, and explicit test-ID locators. Scope ambiguous matches through chaining or filtering instead of fragile DOM paths.
- Await locator actions and retrying assertions such as `await expect(locator).toBeVisible()`; avoid immediate visibility checks as eventual assertions.
- Control external dependency responses with routing where those services are outside the test's purpose.
- Use controlled database fixtures; keep browser and OS versions consistent for visual comparisons.
- Diagnose failures with Inspector, UI mode, and traces. Prefer first-retry traces on CI over tracing every passing execution.
- Cover the supported browsers. Install only the browsers required by CI jobs.
- Run tests in CI, check TypeScript separately, and use existing linting to catch unawaited promises.
- Review dependency updates and browser compatibility deliberately. Use parallelism or sharding when data isolation supports it.
- Use soft assertions only for checks whose failure still permits meaningful continuation.

## Implementation judgment

Preserve the repository's runner, module format, naming, and fixture conventions. Add page objects or shared fixtures when they remove demonstrated repetition or clarify ownership; do not scaffold an abstract framework for a small suite.

Prefer observable readiness over fixed sleeps. Do not silence failures with forced clicks, arbitrary timeout increases, unconditional skips, extra retries, or weakened assertions. If a workaround is necessary, explain its evidence and limits.

Create and clean up data owned by the test, including when an assertion fails. Check whether shared authenticated sessions also share mutable server state before enabling parallel writes. Treat saved authentication state as a secret and keep it out of version control. Mock peripheral services without replacing the core integration the scenario is intended to exercise.

Keep target configuration consistent with test navigation. Do not silently redirect tests to production or run destructive scenarios against an environment whose intended use is unclear. Add server startup configuration only when an actual startup command and readiness endpoint exist.

## Verification and failure investigation

Use existing package scripts where available. For configuration changes, check type checking and test discovery before execution. For changed behavior, run the affected tests and relevant browser projects; broaden only when scope or failures justify it.

For flakes, capture the failing test, browser, command, and trace. Distinguish application defects, locator ambiguity, data collisions, synchronization errors, and environment problems before editing. Reproduce and verify the specific cause; use a bounded repeated run when intermittency warrants it. Report unresolved failures rather than retrying until a pass appears.

A discovered test is not an executed test, and a retry pass is still evidence of flakiness. State which commands ran, their outcomes, and material untested conditions. For reviews, prioritize findings by impact and cite files and lines with concrete failure scenarios.

## Source maintenance

The linked guide provides the baseline; the workflow and scope decisions above adapt it to SDET tasks. Consult the relevant official API documentation when an API or version behavior is uncertain. Read the installed version from the repository rather than encoding a fixed version in this skill. Update guidance when verified upstream changes affect the task.

## Repository CLI workflow

Use the official [playwright-cli skill](../playwright-cli/SKILL.md) for browser commands. Read its [generation workflow](../playwright-cli/references/test-generation.md) for planning or authoring, and [test debugging](../playwright-cli/references/playwright-tests.md) for diagnosis. Keep upstream files unchanged; the following project-specific rules govern their use here.

- Invoke the pinned local CLI with `npm run pw:cli -- <arguments>` instead of assuming a global executable. Refresh its skill with `npm run pw:skills` after intentional dependency upgrades.
- The runner is currently 1.57.0 and lacks `--debug=cli`. Check local help after upgrades. Until supported, use `npm run test:debug -- <file> --project=chromium`, UI mode, and traces for test diagnosis; do not use the newer attach workflow or `npx playwright cli` fallback.
- For standalone exploration, read BASE_URL and `tests/seed.spec.ts` first. The CLI does not run test fixtures or inherit the runner configuration. The current seed only navigates and checks homepage readiness; reproduce its navigation with a named CLI session. If setup gains authentication or custom fixtures, reproduce them explicitly or use a verified compatible runner integration. Close only the session started for the task.
- Planning: explore the requested behavior and save steps, expected outcomes, data, seed, and test mapping under `specs/*.plan.md`. Separate observations from intended requirements. Start with `specs/navigation.plan.md` for existing coverage.
- Generation: implement agreed scenarios under `tests/`, checking locators live. Preserve existing grouping and avoid duplicate coverage; one test per file is not a project requirement. CLI snapshot refs are temporary handles, not selectors to persist in specs.
- Diagnosis: capture the failing command, project, and evidence before editing. Healing: repair demonstrated test defects, then verify. Do not change expected behavior based only on the current UI or introduce skip/fixme to hide a regression. If intent is unresolved, report the discrepancy and request clarification while continuing independent work.
- After a change, run `npm run typecheck`, the affected Chromium tests, then relevant browser projects. Limit an autonomous repair attempt to three evidence-based patches; if the same failure persists, report the blocker rather than weakening coverage.