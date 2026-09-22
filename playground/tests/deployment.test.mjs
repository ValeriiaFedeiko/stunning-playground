import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkDeployment, verifyHealth } from '../deployment.mjs';

const revision = 'a'.repeat(40);
const healthy = { ready: true, access: 'public', authentication: false, ai: false, revision };

test('release gate requires public access and the exact deployed commit', () => {
  verifyHealth(healthy, revision);
  for (const change of [
    { ready: false }, { access: 'private' }, { authentication: true }, { ai: true },
    { revision: 'b'.repeat(40) }, { revision: undefined },
  ]) assert.throws(() => verifyHealth({ ...healthy, ...change }, revision));
  assert.throws(() => verifyHealth(null, revision));
  assert.throws(() => verifyHealth(healthy, ''));
});

test('cold start or stale release can recover within the bounded readiness check', async () => {
  let calls = 0, pauses = 0;
  await checkDeployment(revision, {
    attempts: 3, pause: async () => { pauses++; }, log: () => {},
    fetchHealth: async () => {
      calls++;
      if (calls === 1) throw Error('Timed out');
      return Response.json(calls === 2 ? { ...healthy, revision: 'b'.repeat(40) } : healthy);
    },
  });
  assert.equal(calls, 3);
  assert.equal(pauses, 2);
});

test('unavailable and private backends fail publication after the final attempt', async () => {
  for (const fetchHealth of [
    async () => { throw Error('Connection refused'); },
    async () => new Response('Unavailable', { status: 503 }),
    async () => Response.json({ ...healthy, access: 'private' }),
  ]) {
    let calls = 0;
    await assert.rejects(checkDeployment(revision, {
      attempts: 2, pause: async () => {}, log: () => {},
      fetchHealth: async () => { calls++; return fetchHealth(); },
    }), /Pages was not published/);
    assert.equal(calls, 2);
  }
});
