import { test, expect } from '@playwright/test';
import { spawn, ChildProcess } from 'node:child_process';
import path from 'node:path';

let server: ChildProcess;
let serverLog = '';
const url = 'http://127.0.0.1:4175';
const token = 'integration-only-test-token-123456';
test.beforeAll(async ({ request }) => {
  server = spawn(process.execPath, [path.resolve(__dirname, '../server.mjs')], {
    env: { ...process.env, PORT: '4175', HOST: '127.0.0.1', PLAYGROUND_ACCESS: 'private', PLAYGROUND_TOKEN: token, ALLOWED_ORIGIN: ' http://127.0.0.1:4174/ ' },
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  server.stdout?.on('data', chunk => { serverLog += chunk.toString(); });
  await expect.poll(async () => {
    try { return (await request.get(`${url}/api/health`)).status(); } catch { return 0; }
  }).toBe(200);
});
test.afterAll(() => { server?.kill(); });
test('private backend requires its token for jobs and artifacts', async ({ request }) => {
  expect((await request.get(`${url}/api/session`)).status()).toBe(401);
  expect((await request.get(`${url}/api/session`, { headers: { Authorization: `Bearer ${token}` } })).status()).toBe(200);
  expect((await request.post(`${url}/api/jobs`, { data: {} })).status()).toBe(401);
  const artifact = `${url}/api/jobs/00000000-0000-0000-0000-000000000000/artifact/report.json`;
  expect((await request.get(artifact)).status()).toBe(401);
  expect((await request.get(artifact, { headers: { Authorization: `Bearer ${token}` } })).status()).toBe(404);
});

test('connection verifies tokens across origins and leaves errors visible', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Connection' }).click();
  await page.getByLabel('Backend URL').fill(url);
  await page.getByLabel('Backend access token').fill('wrong-token');
  await page.locator('#save-connection').click();
  await expect(page.locator('#connection-error')).toContainText('backend rejected your token (401)');
  await expect(page.locator('#connection-dialog')).toBeVisible();
  await expect(page.locator('#connection-status')).toHaveText('Token rejected');
  await expect(page.locator('#execute')).toBeDisabled();
  await page.getByLabel('Backend access token').fill(`  ${token}  `);
  await page.locator('#save-connection').click();
  await expect(page.locator('#connection-dialog')).not.toBeVisible();
  await expect(page.locator('#connection-status')).toHaveText('Connected · token verified');
  await expect(page.locator('#execute')).toBeEnabled();
  await expect(page.locator('#connection-notice')).toBeHidden();
  await page.reload();
  await expect(page.locator('#connection-status')).toHaveText('Sign-in required');
  await expect(page.locator('#connection-notice')).toContainText('Backend is online');
  await expect(page.locator('#execute')).toBeDisabled();
});

test('a rejected run invalidates the previously verified connection', async ({ page }) => {
  await page.goto(url);
  await page.getByRole('button', { name: 'Connection' }).click();
  await page.getByLabel('Backend access token').fill(token);
  await page.locator('#save-connection').click();
  await expect(page.locator('#connection-status')).toHaveText('Connected · token verified');
  await page.route('**/api/jobs', route => route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ error: 'Unauthorized' }) }));
  await page.locator('#execute').click();
  await expect(page.locator('#connection-status')).toHaveText('Token rejected');
  await expect(page.locator('#connection-notice')).toContainText('(401)');
  await expect(page.locator('#execute')).toBeDisabled();
});

test('blocked origins are explained and logged without credential values', async ({ page, request }) => {
  await request.get(`${url}/api/session`);
  await request.get(`${url}/api/session`, { headers: { Authorization: `Bearer ${token}` } });
  await request.get(`${url}/api/health`, { headers: { Origin: 'https://blocked.example', Authorization: `Bearer ${token}` } });
  await expect.poll(() => serverLog).toContain('origin_or_host_denied');
  expect(serverLog).toContain('invalid_or_missing_token');
  expect(serverLog).toContain('token_verified');
  expect(serverLog).not.toContain(token);
  expect(serverLog).not.toContain('wrong-token');
  await page.route('**/api/health', route => route.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ error: 'Origin not allowed' }) }));
  await page.goto('/');
  await expect(page.locator('#connection-status')).toHaveText('Access blocked');
  await expect(page.locator('#connection-notice')).toContainText('ALLOWED_ORIGIN');
});
