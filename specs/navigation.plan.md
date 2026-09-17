# Documentation navigation

Target: the configured BASE_URL, currently https://playwright.dev.
Seed: `tests/seed.spec.ts`. Fresh context, no authentication or extra fixtures.
Coverage: Chromium, Firefox, WebKit.
This plan describes existing coverage rather than requesting duplicate tests.

## 1. Homepage identity

Test: `tests/navigation.spec.ts` / `has title`.

1. Open the homepage.
   - Expect: the page title contains Playwright.

## 2. Getting started

Test: `tests/navigation.spec.ts` / `get started link`.

1. Open the homepage in a fresh context.
2. Follow the Get started link.
   - Expect: the Installation heading is visible.

No mutable test data or cleanup is required. When changing the target application,
replace this plan and seed expectations with that application's intended behavior.
