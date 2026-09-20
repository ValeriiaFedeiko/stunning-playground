import { test, expect, APIRequestContext } from '@playwright/test';
import { spawn, ChildProcess } from 'node:child_process';
import path from 'node:path';

const url = 'http://127.0.0.1:4176';
const headers = { Origin: url, 'Content-Type': 'application/json' };
const data = { mode: 'plan', variant: 'healthy', task: 'My public plan', ai: false };
let server: ChildProcess;
test.beforeAll(async ({ request }) => {
  server = spawn(process.execPath, [path.resolve(__dirname, '../server.mjs')], {
    env: { ...process.env, PORT: '4176', HOST: '127.0.0.1', PLAYGROUND_ACCESS: 'public', PUBLIC_ORIGIN: url, TRUST_RENDER_PROXY: 'false', VISITOR_SESSION_MS: '86400000', RESULT_RETENTION_MS: '3600000', PLAYGROUND_TOKEN: 'private-token-must-not-bypass-visitors', OPENAI_API_KEY: '', OPENAI_MODEL: '' },
    stdio: 'ignore',
  });
  await expect.poll(async () => {
    try { return (await request.get(`${url}/api/health`)).status(); } catch { return 0; }
  }).toBe(200);
});
test.afterAll(() => server?.kill());

async function session(request: APIRequestContext) {
  const response = await request.post(`${url}/api/session`, { headers, data: {} });
  expect(response.status()).toBe(200);
  return response.json();
}
async function completed(request: APIRequestContext, id: string) {
  await expect.poll(async () => (await (await request.get(`${url}/api/jobs/${id}`)).json()).status, { timeout: 30000 }).toBe('complete');
}

test('public visitor prepares a plan and reopens results after refresh without a token', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('playground-backend', 'https://outdated.invalid'));
  await page.goto(url);
  await expect(page.getByText('Visitor session ready')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Connection', exact: false })).toBeHidden();
  await expect(page.locator('#quota-notice')).toContainText('35 of 35 requests remaining');
  await page.getByRole('button', { name: 'Planner' }).click();
  const demo = page.frameLocator('#preview');
  await demo.getByLabel('New task').fill('Plan my public release');
  await demo.getByRole('button', { name: 'Add task', exact: true }).click();
  await expect(page.getByRole('tabpanel')).toContainText('Plan my public release', { timeout: 30000 });
  await expect(page.locator('#quota-notice')).toContainText('34 of 35 requests remaining');
  await page.reload();
  await page.locator('#history').getByRole('button', { name: /Plan my public release/ }).click();
  await expect(page.getByRole('tabpanel')).toContainText('Plan my public release');
  await page.getByRole('tab', { name: 'Evidence' }).click();
  await expect(page.getByRole('img', { name: 'Actual browser state' })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /report.json/ }).click();
  expect((await download).suggestedFilename()).toBe('report.json');
});

test('jobs, lists, events, artifacts and cancellation are private to their visitor', async ({ playwright }) => {
  const owner = await playwright.request.newContext();
  const other = await playwright.request.newContext();
  try {
    await session(owner); await session(other);
    const response = await owner.post(`${url}/api/jobs`, { headers, data });
    expect(response.status()).toBe(202);
    const job = await response.json();
    for (const suffix of ['', '/events', '/artifact/report.json']) expect((await other.get(`${url}/api/jobs/${job.id}${suffix}`)).status()).toBe(404);
    expect((await other.delete(`${url}/api/jobs/${job.id}`, { headers })).status()).toBe(404);
    expect(await (await other.get(`${url}/api/jobs`)).json()).toEqual([]);
    expect((await owner.delete(`${url}/api/jobs/${job.id}/events`, { headers })).status()).toBe(405);
    await completed(owner, job.id);
    expect((await owner.get(`${url}/api/jobs/${job.id}/artifact/report.json`)).status()).toBe(200);
  } finally { await owner.dispose(); await other.dispose(); }
});

test('public writes reject untrusted origins, missing cookies and paid AI', async ({ request }) => {
  expect((await request.post(`${url}/api/session`, { data: {} })).status()).toBe(403);
  expect((await request.post(`${url}/api/session`, { headers: { ...headers, Origin: 'https://untrusted.example' }, data: {} })).status()).toBe(403);
  expect((await request.get(`${url}/api/jobs`, { headers: { Authorization: 'Bearer private-token-must-not-bypass-visitors' } })).status()).toBe(401);
  await session(request);
  expect((await request.post(`${url}/api/jobs`, { headers, data: null })).status()).toBe(400);
  expect((await request.post(`${url}/api/jobs`, { headers, data: { ...data, ai: true } })).status()).toBe(403);
  expect((await session(request)).remaining).toBe(35);
});

test('35 accepted requests block only new runs while results remain readable', async ({ request, page }) => {
  test.setTimeout(120000);
  await session(request);
  const first = await (await request.post(`${url}/api/jobs`, { headers, data })).json();
  await completed(request, first.id);
  for (let i = 1; i < 35; i++) {
    let response;
    await expect.poll(async () => {
      response = await request.post(`${url}/api/jobs`, { headers, data });
      return response.status();
    }).toBe(202);
    const job = await response!.json();
    expect((await request.delete(`${url}/api/jobs/${job.id}`, { headers })).status()).toBe(200);
  }
  await expect.poll(async () => {
    const response = await request.post(`${url}/api/jobs`, { headers, data });
    expect(response.status()).toBe(429);
    expect(response.headers()['retry-after']).toBeTruthy();
    return (await response.json()).error;
  }).toContain('All 35 requests');
  expect((await session(request)).remaining).toBe(0);
  expect((await request.get(`${url}/api/jobs/${first.id}/artifact/report.json`)).status()).toBe(200);
  await page.context().addCookies((await request.storageState()).cookies);
  await page.goto(url);
  await expect(page.locator('#quota-notice')).toContainText('0 of 35 requests remaining');
  await expect(page.locator('#execute')).toBeDisabled();
  await page.locator('#history').getByRole('button').last().click();
  await expect(page.getByRole('tabpanel')).toContainText('My public plan');
});
