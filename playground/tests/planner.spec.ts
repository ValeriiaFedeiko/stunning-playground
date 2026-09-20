import { test, expect } from '@playwright/test';

test('Add task prepares a plan with the preview text and supports reset and Enter', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Local backend online')).toBeVisible();
  await page.getByRole('button', { name: 'Planner' }).click();
  const demo = page.frameLocator('#preview');
  const input = demo.getByLabel('New task');
  await input.fill('Prepare the release checklist');
  const submitted = page.waitForRequest(request => request.url().endsWith('/api/jobs') && request.method() === 'POST');
  await demo.getByRole('button', { name: 'Add task', exact: true }).click();
  expect((await submitted).postDataJSON()).toMatchObject({ mode: 'plan', task: 'Prepare the release checklist', variant: 'healthy' });
  await expect(demo.getByRole('button', { name: 'Preparing plan…' })).toBeDisabled();
  await expect(page.getByRole('tab', { name: 'Plan', exact: true })).toHaveAttribute('aria-selected', 'true', { timeout: 30000 });
  await expect(page.getByRole('tabpanel')).toContainText('Prepare the release checklist');
  await expect(page.locator('#run-status')).toHaveText('planned');
  await expect(demo.getByRole('listitem')).toHaveCount(0);
  await expect(page.getByLabel('Task to create')).toHaveValue('Prepare the release checklist');
  await expect(demo.getByRole('button', { name: 'Add task', exact: true })).toBeEnabled();

  await page.getByRole('button', { name: 'Reset demo' }).click();
  await expect(input).toBeEmpty();
  await page.getByLabel('Application state').selectOption('broken');
  await expect.poll(() => page.frame({ url: /demo.html\?variant=broken/ })?.url()).toContain('variant=broken');
  await input.fill('Plan the next release');
  await input.press('Enter');
  await expect(page.getByRole('tabpanel')).toContainText('Plan the next release', { timeout: 30000 });
  await expect(page.getByRole('tabpanel')).toContainText('Variant: broken');
  await expect(page.locator('#history').getByRole('button')).toHaveCount(2);
});

test('Planner rejects blank tasks and preserves input after a failed submission', async ({ page }) => {
  let submissions = 0;
  await page.route('**/api/jobs', async route => {
    submissions++;
    await route.fulfill({ status: 503, json: { error: 'Planning is temporarily unavailable' } });
  });
  await page.goto('/');
  await expect(page.getByText('Local backend online')).toBeVisible();
  await page.getByRole('button', { name: 'Planner' }).click();
  const demo = page.frameLocator('#preview');
  await demo.getByLabel('New task').fill('   ');
  await demo.getByRole('button', { name: 'Add task', exact: true }).click();
  await expect(page.locator('#toast')).toHaveText('Enter a task to plan.');
  expect(submissions).toBe(0);
  await demo.getByLabel('New task').fill('Keep my planning request');
  await demo.getByRole('button', { name: 'Add task', exact: true }).click();
  await expect(page.locator('#toast')).toHaveText('Planning is temporarily unavailable');
  await expect(demo.getByLabel('New task')).toHaveValue('Keep my planning request');
  await expect(demo.getByRole('button', { name: 'Add task', exact: true })).toBeEnabled();
  expect(submissions).toBe(1);
});

test('Planner requires a connection while the other modes retain the local demo', async ({ page }) => {
  await page.route('**/api/health', route => route.fulfill({ json: { authentication: true, ai: false } }));
  await page.goto('/');
  await expect(page.locator('#connection-status')).toHaveText('Sign-in required');
  await page.getByRole('button', { name: 'Planner' }).click();
  const demo = page.frameLocator('#preview');
  await demo.getByLabel('New task').fill('An offline idea');
  await expect(demo.getByRole('button', { name: 'Add task', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Runner' }).click();
  await demo.getByRole('button', { name: 'Add task', exact: true }).click();
  await expect(demo.getByRole('listitem')).toHaveText('An offline idea');
});
