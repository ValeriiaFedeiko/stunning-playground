import { test, expect } from '@playwright/test';
import { spawn, ChildProcess } from 'node:child_process';
import path from 'node:path';

let server: ChildProcess;
const url = 'http://127.0.0.1:4175';
const token = 'integration-only-test-token-123456';
test.beforeAll(async ({ request }) => {
  server = spawn(process.execPath, [path.resolve(__dirname, '../server.mjs')], {
    env: { ...process.env, PORT: '4175', HOST: '127.0.0.1', PLAYGROUND_TOKEN: token },
    stdio: 'ignore',
  });
  await expect.poll(async () => {
    try { return (await request.get(`${url}/api/health`)).status(); } catch { return 0; }
  }).toBe(200);
});
test.afterAll(() => { server?.kill(); });
test('private backend requires its token for jobs and artifacts', async ({ request }) => {
  expect((await request.post(`${url}/api/jobs`, { data: {} })).status()).toBe(401);
  const artifact = `${url}/api/jobs/00000000-0000-0000-0000-000000000000/artifact/report.json`;
  expect((await request.get(artifact)).status()).toBe(401);
  expect((await request.get(artifact, { headers: { Authorization: `Bearer ${token}` } })).status()).toBe(404);
});
