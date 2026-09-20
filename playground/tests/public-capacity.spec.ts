import { test, expect } from '@playwright/test';
import { spawn, ChildProcess } from 'node:child_process';
import path from 'node:path';

const url = 'http://127.0.0.1:4178';
const headers = { Origin: url, 'Content-Type': 'application/json' };
let server: ChildProcess;
test.beforeAll(async ({ request }) => {
  server = spawn(process.execPath, [path.resolve(__dirname, '../server.mjs')], {
    env: { ...process.env, PORT: '4178', HOST: '127.0.0.1', PLAYGROUND_ACCESS: 'public', PUBLIC_ORIGIN: url, TRUST_RENDER_PROXY: 'false', VISITOR_SESSION_MS: '86400000', RESULT_RETENTION_MS: '3600000', OPENAI_API_KEY: '', OPENAI_MODEL: '' },
    stdio: 'ignore',
  });
  await expect.poll(async () => {
    try { return (await request.get(`${url}/api/health`)).status(); } catch { return 0; }
  }).toBe(200);
});
test.afterAll(() => server?.kill());

test('more than 50 jobs evict old terminal work without resetting visitor allowances', async ({ playwright }) => {
  test.setTimeout(90000);
  const owners = await Promise.all([0, 1].map(() => playwright.request.newContext()));
  try {
    for (const owner of owners) expect((await owner.post(`${url}/api/session`, { headers, data: {} })).status()).toBe(200);
    let first = '';
    for (let i = 0; i < 52; i++) {
      const owner = owners[i % 2];
      let response;
      await expect.poll(async () => {
        response = await owner.post(`${url}/api/jobs`, { headers, data: { mode: 'plan', variant: 'healthy', task: 'Capacity test', ai: false } });
        return response.status();
      }).toBe(202);
      const job = await response!.json();
      if (!i) first = job.id;
      expect((await owner.delete(`${url}/api/jobs/${job.id}`, { headers })).status()).toBe(200);
    }
    expect((await owners[0].get(`${url}/api/jobs/${first}`)).status()).toBe(404);
    const lists = await Promise.all(owners.map(async owner => (await owner.get(`${url}/api/jobs`)).json()));
    expect(lists[0].length + lists[1].length).toBe(50);
    for (const owner of owners) expect((await (await owner.get(`${url}/api/session`)).json()).remaining).toBe(9);
  } finally { for (const owner of owners) await owner.dispose(); }
});
