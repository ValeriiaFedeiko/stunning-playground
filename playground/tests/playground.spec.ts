import { test, expect, APIRequestContext } from '@playwright/test';

async function execute(request: APIRequestContext, mode: string, variant: string) {
  const response = await request.post('/api/jobs', { data: { mode, variant, task: 'A real browser task', ai: false } });
  expect(response.status()).toBe(202);
  const job = await response.json();
  let final: any;
  await expect.poll(async () => {
    final = await (await request.get(`/api/jobs/${job.id}`)).json();
    return final.status;
  }, { timeout: 30000 }).toBe('complete');
  return final;
}

test('visitor runs a real browser and inspects evidence', async ({ page }, testInfo) => {
  await page.goto('/');
  await expect(page.getByText('Local backend online')).toBeVisible();
  await page.getByRole('button', { name: 'Run in browser' }).click();
  await expect(page.locator('#run-status')).toHaveText('passed', { timeout: 30000 });
  await page.getByRole('tab', { name: 'Evidence' }).click();
  await expect(page.getByRole('img', { name: 'Actual browser state' })).toBeVisible();
  await expect(page.getByText('Input filled · Task is visible · Task completed', { exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('playground-desktop.png'), fullPage: true });
  await page.getByRole('tab', { name: 'Test code' }).click();
  await expect(page.locator('#result-panel')).toContainText("await expect(item.getByRole('checkbox')).toBeChecked()");
});

test('renamed button fails without healing and repairs with original assertions', async ({ request }) => {
  const failed = await execute(request, 'run', 'renamed');
  expect(failed.result.outcome).toBe('failed');
  const healed = await execute(request, 'heal', 'renamed');
  expect(healed.result.outcome).toBe('repaired');
  expect(healed.result.diff).toContain("getByTestId('add-task')");
  expect(healed.result.checks).toContain('Task completed');
  const trace = await request.get(`/api/jobs/${healed.id}/artifact/trace.zip`);
  expect(trace.ok()).toBeTruthy();
  expect((await trace.body()).subarray(0, 2).toString()).toBe('PK');
});

test('healer preserves application defects as failures', async ({ request }) => {
  const job = await execute(request, 'heal', 'broken');
  expect(job.result.outcome).toBe('failed');
  expect(job.result.diagnosis).toContain('Application defect');
  expect(job.result.diff).toBe('');
});

test('planner and generator expose real page observations and downloadable code', async ({ request }) => {
  const planned = await execute(request, 'plan', 'healthy');
  expect(planned.result.outcome).toBe('planned');
  expect(planned.result.plan).toContain('Task garden');
  const generated = await execute(request, 'generate', 'healthy');
  expect(generated.result.outcome).toBe('generated');
  const code = await request.get(`/api/jobs/${generated.id}/artifact/test.spec.ts`);
  expect(await code.text()).toContain('A real browser task');
});

test('API rejects invalid jobs, cross-origin writes and unavailable AI', async ({ request }) => {
  expect((await request.post('/api/jobs', { data: { mode: 'shell' } })).status()).toBe(400);
  expect((await request.post('/api/jobs', { headers: { Origin: 'https://untrusted.example' }, data: {} })).status()).toBe(403);
  expect((await request.post('/api/jobs', { data: { mode: 'plan', variant: 'healthy', task: 'Test', ai: true } })).status()).toBe(400);
});

test('mobile layout and demo interaction remain usable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const demo = page.frameLocator('#preview');
  await demo.getByLabel('New task').fill('Try the demo');
  await demo.getByRole('button', { name: 'Add task' }).click();
  await expect(demo.getByRole('listitem')).toHaveText('Try the demo');
  await page.getByRole('button', { name: 'Reset demo' }).click();
  await expect(demo.getByRole('listitem')).toHaveCount(0);
});

test('queued and active jobs cancel without blocking subsequent execution', async ({ request }) => {
  const data = { mode: 'run', variant: 'broken', task: 'Cancel this', ai: false };
  const active = await (await request.post('/api/jobs', { data })).json();
  const queued = await (await request.post('/api/jobs', { data })).json();
  expect((await (await request.delete(`/api/jobs/${queued.id}`)).json()).status).toBe('cancelled');
  expect((await (await request.delete(`/api/jobs/${active.id}`)).json()).status).toBe('cancelled');
  const next = await execute(request, 'run', 'healthy');
  expect(next.result.outcome).toBe('passed');
  expect((await request.delete(`/api/jobs/${next.id}`)).status()).toBe(409);
});
