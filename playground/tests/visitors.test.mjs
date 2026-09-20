import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createVisitors } from '../visitors.mjs';

function visitor(store, headers = {}) {
  const req = { headers, socket: { remoteAddress: '127.0.0.1' } };
  let cookie;
  const result = store.create(req, { setHeader: (_, value) => { cookie = value; } });
  if (cookie) req.headers.cookie = cookie.split(';')[0];
  return { req, cookie, ...result };
}

test('35 accepted jobs exhaust the allowance without preventing session reads', () => {
  const store = createVisitors({ secure: true });
  const { req, session, cookie } = visitor(store);
  assert.match(cookie, /^__Host-playground=/);
  assert.match(cookie, /HttpOnly; SameSite=Lax; Path=/);
  assert.match(cookie, /; Secure$/);
  for (let i = 0; i < 35; i++) assert.equal(store.admit(req, session), null);
  assert.match(store.admit(req, session).error, /All 35 requests/);
  assert.equal(store.info(store.get(req)).remaining, 0);
  assert.equal(store.create(req, { setHeader() { assert.fail('must reuse cookie'); } }).session, session);
  store.sweep();
  assert.equal(store.info(session).used, 35);
});

test('expiration is enforced server-side and an unknown credential is rejected', () => {
  let now = 1000;
  const store = createVisitors({ lifetime: 1000, now: () => now });
  const { req, session } = visitor(store);
  now = 2000;
  assert.equal(store.get(req), undefined);
  assert.match(store.admit(req, session).error, /expired/);
  store.sweep();
  const next = store.create(req, { setHeader() {} }).session;
  assert.notEqual(next.id, session.id);
  assert.equal(next.used, 0);
  req.headers.cookie = `playground-local=${'a'.repeat(64)}`;
  assert.equal(store.get(req), undefined);
});

test('cookie clearing and spoofed forwarding headers do not evade IP session limits', () => {
  const store = createVisitors();
  for (let i = 0; i < 10; i++) assert.ok(visitor(store, { 'cf-connecting-ip': `192.0.2.${i}`, 'x-forwarded-for': `192.0.2.${i}` }).session);
  assert.match(visitor(store).error, /Too many visitor sessions/);
});

test('global admission limit survives new visitor identities and recovers after its window', () => {
  let now = 0;
  const store = createVisitors({ now: () => now });
  for (let i = 0; i < 3; i++) {
    const { req, session } = visitor(store);
    for (let j = 0; j < (i === 2 ? 30 : 35); j++) assert.equal(store.admit(req, session), null);
  }
  const { req, session } = visitor(store);
  assert.match(store.admit(req, session).error, /hourly capacity/);
  assert.equal(session.used, 0);
  now = 3600001; store.sweep();
  assert.equal(store.admit(req, session), null);
});
