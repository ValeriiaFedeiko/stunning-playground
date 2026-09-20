import { test, expect } from '@playwright/test';
import { spawn, ChildProcess } from 'node:child_process';
import path from 'node:path';
import { access } from 'node:fs/promises';

const url = 'http://127.0.0.1:4177';
const headers = { Origin: url, 'Content-Type': 'application/json' };
let server: ChildProcess;
test.beforeAll(async ({ request }) => {
  server = spawn(process.execPath, [path.resolve(__dirname, '../server.mjs')], {
    env: { ...process.env, PORT: '4177', HOST: '127.0.0.1', PLAYGROUND_ACCESS: 'public', PUBLIC_ORIGIN: url, TRUST_RENDER_PROXY: 'false', VISITOR_SESSION_MS: '15000', RESULT_RETENTION_MS: '1000', OPENAI_API_KEY: '', OPENAI_MODEL: '' },
    stdio: 'ignore',
  });
  await expect.poll(async () => {
    try { return (await request.get(`${url}/api/health`)).status(); } catch { return 0; }
  }).toBe(200);
});
test.afterAll(() => server?.kill());

test('cleanup removes completed artifacts without restoring quota or deleting active work', async ({ request }) => {
  await request.post(`${url}/api/session`, { headers, data: {} });
  const job = await (await request.post(`${url}/api/jobs`, { headers, data: { mode: 'run', variant: 'broken', task: 'Retained while running', ai: false } })).json();
  // The broken-action assertion takes longer than retention; it must remain accessible.
  await expect.poll(async () => {
    const response = await request.get(`${url}/api/jobs/${job.id}`);
    expect(response.status()).toBe(200);
    return (await response.json()).status;
  }, { timeout: 12000 }).toBe('complete');
  await expect.poll(async () => (await request.get(`${url}/api/jobs/${job.id}`)).status()).toBe(404);
  expect((await (await request.get(`${url}/api/session`)).json()).remaining).toBe(34);
  await expect.poll(async () => {
    try { await access(path.resolve(__dirname, `../artifacts/4177/${job.id}`)); return true; } catch { return false; }
  }).toBe(false);
});

test('expired visitors reconnect without replaying work and receive a fresh allowance', async ({ page }) => {
  await page.goto(url);
  await expect(page.getByText('Visitor session ready')).toBeVisible();
  await page.getByRole('button', { name: 'Planner' }).click();
  const input = page.frameLocator('#preview').getByLabel('New task');
  await input.fill('Keep this unsent idea');
  await expect(page.locator('#connection-status')).toHaveText('Session expired', { timeout: 20000 });
  await expect(page.locator('#execute')).toBeDisabled();
  await page.getByRole('button', { name: 'Reconnect', exact: true }).click();
  await expect(page.getByText('Visitor session ready')).toBeVisible();
  await expect(page.locator('#quota-notice')).toContainText('35 of 35 requests remaining');
  await expect(input).toHaveValue('Keep this unsent idea');
  await expect(page.locator('#history').getByRole('button')).toHaveCount(0);
});
