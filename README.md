# stunning-playground

## Live Skill Playground

The [public playground](https://stunning-playground.onrender.com/) runs all four
demo workflows without asking visitors for a token. The
[GitHub Pages entry](https://valeriiafedeiko.github.io/stunning-playground/)
redirects there after the public deployment is configured and published.

Run `npm run dev` and open http://127.0.0.1:4173 to explore skills with real
Playwright execution, live progress, screenshots, traces, and downloadable tests.
See [the playground guide](playground/README.md) for model configuration,
Docker hosting, GitHub Pages deployment, and the prototype's execution limits.
For the existing Render service, apply [render.yaml](render.yaml) or the settings
in [public.env.example](playground/public.env.example); pushing these files alone
does not change an existing service's dashboard settings.

Run `npm run test:playground` to verify the app independently of the example suite.

A standalone Playwright + TypeScript test project. The starter tests check navigation on https://playwright.dev in Chromium, Firefox, and WebKit.

## Setup

Use Node.js **24.11.0**, pinned in `.nvmrc` and used by CI. With nvm on macOS/Linux, run `nvm install` and `nvm use`. With nvm-windows, run `nvm install 24.11.0` and `nvm use 24.11.0`.

```sh
npm ci
npx playwright install
npm run typecheck
npm test
```

On Linux, use `npx playwright install --with-deps` to also install browser system dependencies. Commit `package-lock.json` when changing dependencies, and reinstall Playwright browsers after updating Playwright.

## Commands

| Command | Purpose |
| --- | --- |
| `npm test` | Run tests across all three browsers |
| `npm run test:chromium` | Run Chromium only |
| `npm run test:headed` | Run with visible browser windows |
| `npm run test:ui` | Open Playwright UI mode |
| `npm run test:debug` | Debug with the Playwright Inspector |
| `npm run test:report` | Open the last HTML report |
| `npm run typecheck` | Check tests and configuration without emitting JavaScript |
| `npm run codegen -- https://playwright.dev` | Generate test actions for a URL |

## Target website

`playwright.config.ts` reads `BASE_URL`, defaulting to `https://playwright.dev`. Tests use relative navigation (`page.goto('/')`). Override the target in PowerShell:

```powershell
$env:BASE_URL = 'http://localhost:3000'
npm run test:chromium
Remove-Item Env:BASE_URL
```

Or in bash:

```sh
BASE_URL=http://localhost:3000 npm run test:chromium
```

The current assertions are specific to the Playwright documentation site. Update them when switching to another application. Environment variables are read from the shell; `.env` files are not loaded automatically. This repository does not start an application server. If a local application is added, configure Playwright's `webServer` with its actual startup command and readiness URL.

## Test organization and debugging

Keep specs in `tests/`, grouped by behavior. Add shared fixtures or page objects when setup or interactions repeat. Tests should run independently because parallel execution is enabled.

TypeScript checks `tests/**/*.ts` and `playwright.config.ts`. Playwright runs TypeScript directly, so no build step is required; run `typecheck` separately.

HTML reports are written to `playwright-report/` and failure screenshots and traces to `test-results/`. Local runs retain traces on failure. CI records a trace on the first retry and retries failed tests up to twice. Open a trace from the HTML report or run `npx playwright show-trace <path-to-trace.zip>`.

## Agent-assisted testing

The repository includes Microsoft's official `playwright-cli` skill and our
`sdet-playwright` standards in `.agents/skills/`. The CLI is a pinned development
dependency, available after `npm ci`; no global installation is needed.

```sh
npm run pw:cli -- --help
npm run pw:cli -- -s=explore open https://playwright.dev
npm run pw:cli -- -s=explore snapshot
npm run pw:cli -- -s=explore close
npm run test:seed
```

Use `npm run pw:cli --` in place of the upstream skill's `playwright-cli`
commands. Use the configured BASE_URL when exploring a different target; the CLI
does not automatically apply `playwright.config.ts` or execute test fixtures.

The installed test runner is 1.57.0. It does not support the newer `--debug=cli`
attachment workflow in the upstream skill. Use `npm run test:debug --
tests/navigation.spec.ts --project=chromium`, UI mode, and traces for runner
debugging. Standalone CLI exploration is suitable for the current seed, which
only navigates to the homepage. If fixtures or authentication are added, reproduce
that setup explicitly or upgrade and verify runner support before using attach.

Example requests:

- `$sdet-playwright plan navigation coverage using the playwright-cli skill; save the plan under specs/`.
- `$sdet-playwright implement a scenario from specs/navigation.plan.md, reusing existing tests where covered`.
- `$sdet-playwright diagnose the failing navigation test and repair only demonstrated test defects`.

Plans record intended behavior. Observing different behavior is not enough to
rewrite expectations or skip a failing test. Run type checking, focused tests,
then the relevant browser projects after changes. `tests/seed.spec.ts` is also
a small homepage readiness check, so the suite now has nine browser executions.

The official skill is generated from `@playwright/cli` (Apache-2.0), with its
license included in the skill directory. Refresh it with `npm run pw:skills`
after deliberate CLI upgrades. Keep project-specific compatibility and workflow
rules in `sdet-playwright`, because refresh replaces upstream skill files.

## CI workflow

The GitHub Actions workflow runs on pushes, pull requests, and manual dispatch. It installs locked dependencies and all three browsers, checks types, and runs the tests with one worker. Reports and failure artifacts are uploaded as `playwright-results` and retained for 14 days. CI rejects committed `test.only` calls.
