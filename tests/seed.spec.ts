import { test, expect } from '@playwright/test';

// Exploration starts from the configured target in a fresh browser context.
test('seed: documentation home is ready', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Get started', exact: true })).toBeVisible();
});
