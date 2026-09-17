import { test, expect } from '@playwright/test';

// Plan: specs/navigation.plan.md
// Seed: tests/seed.spec.ts (each scenario performs its own navigation).

test.describe('Playwright documentation navigation', () => {
  test('has title', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Playwright/);
  });

  test('get started link', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Get started' }).click();
    await expect(page.getByRole('heading', { name: 'Installation' })).toBeVisible();
  });
});
