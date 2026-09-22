import http from 'node:http';
import { readFile, mkdir, readdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { fork } from 'node:child_process';
import { createVisitors, positive } from './visitors.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || '127.0.0.1';
const token = process.env.PLAYGROUND_TOKEN || '';
const access = process.env.PLAYGROUND_ACCESS || 'private';
const revision = process.env.RENDER_GIT_COMMIT || process.env.RELEASE_REVISION || 'development';
if (!['private', 'public'].includes(access)) throw Error('PLAYGROUND_ACCESS must be private or public');
const publicAccess = access === 'public';
const loopback = ['127.0.0.1', 'localhost', '::1'].includes(host);
const publicOrigin = process.env.PUBLIC_ORIGIN || (loopback ? `http://127.0.0.1:${port}` : '');
if (publicAccess && (!publicOrigin || new URL(publicOrigin).origin !== publicOrigin || (!loopback && !publicOrigin.startsWith('https://')))) throw Error('Public hosting requires a canonical HTTPS PUBLIC_ORIGIN');
if (!publicAccess && !loopback && token.length < 24) throw Error('Remote hosting requires PLAYGROUND_TOKEN with at least 24 characters.');
const visitors = createVisitors({ secure: publicOrigin.startsWith('https:'), trustRender: process.env.TRUST_RENDER_PROXY === 'true', lifetime: positive('VISITOR_SESSION_MS', 86400000) });
const retention = positive('RESULT_RETENTION_MS', 3600000);
const jobs = new Map();
const queue = [];
let active;
const artifacts = path.join(root, 'artifacts', String(port));
await mkdir(artifacts, { recursive: true });
// Artifacts are private, short-lived local data; remove only UUID job directories.
for (const name of await readdir(artifacts)) if (/^[a-f0-9-]{36}$/.test(name)) await rm(path.join(artifacts, name), { recursive: true, force: true });
const allowedOrigins = new Set((process.env.ALLOWED_ORIGIN || '').split(',').map(value => value.trim().replace(/\/$/, '')).filter(Boolean));
const equal = (a, b) => Buffer.byteLength(a) === Buffer.byteLength(b) && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const json = (res, status, data) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };
const publicJob = j => ({ id: j.id, status: j.status, options: j.options, events: j.events, result: j.result, created: j.created });
const running = j => j === active || ['running', 'queued'].includes(j.status);
function removeJob(j) {
  jobs.delete(j.id);
  for (const res of j.listeners) res.end();
  j.listeners.clear();
  void rm(path.join(artifacts, j.id), { recursive: true, force: true }).catch(() => console.warn('Artifact cleanup failed'));
}
function cleanup() {
  visitors.sweep();
  for (const j of jobs.values()) if (!running(j) && Date.now() - (j.finished || Date.parse(j.created)) >= retention) removeJob(j);
}
const cleanupTimer = setInterval(cleanup, Math.min(60000, retention)); cleanupTimer.unref();
function limited(res, error) {
  res.setHeader('Retry-After', String(error.retryAfter || 5));
  return json(res, 429, { error: error.error });
}
function stopWorker(worker) {
  if (!worker || worker.exitCode !== null) return;
  if (worker.connected) worker.send({ cancel: true });
  const force = setTimeout(() => worker.kill(), 5000);
  force.unref(); worker.once('exit', () => clearTimeout(force));
}
function emit(j, message) {
  j.events.push({ ...message, time: new Date().toISOString() });
  if (message.result) j.result = message.result;
  for (const res of j.listeners) res.write(`data: ${JSON.stringify(publicJob(j))}\n\n`);
}
function pump() {
  if (active || !queue.length) return;
  const j = queue.shift(); active = j; j.status = 'running'; emit(j, { text: 'Worker started · fresh Chromium browser' });
  const workerEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) => /^(PATH|SYSTEMROOT|WINDIR|TEMP|TMP|HOME|USERPROFILE|LOCALAPPDATA|LANG|LC_ALL|PLAYWRIGHT_BROWSERS_PATH)$/i.test(key)));
  if (!publicAccess && j.options.ai) { workerEnv.OPENAI_API_KEY = process.env.OPENAI_API_KEY; workerEnv.OPENAI_MODEL = process.env.OPENAI_MODEL; }
  const worker = fork(path.join(root, 'worker.mjs'), [], { stdio: ['ignore', 'ignore', 'pipe', 'ipc'], env: workerEnv });
  j.worker = worker;
  const timeout = setTimeout(() => { j.status = 'failed'; emit(j, { text: 'Execution exceeded 90 seconds.' }); stopWorker(worker); }, 90000);
  worker.on('message', msg => emit(j, msg));
  worker.on('error', err => emit(j, { text: `Worker error: ${err.message}` }));
  worker.stderr.on('data', () => {});
  worker.on('exit', code => {
    clearTimeout(timeout);
    j.finished = Date.now();
    if (j.status === 'running') j.status = code === 0 && j.result ? 'complete' : 'failed';
    emit(j, { text: `Job ${j.status}` });
    for (const res of j.listeners) res.end();
    j.listeners.clear(); active = undefined; pump();
  });
  worker.send({ id: j.id, ...j.options, target: `http://127.0.0.1:${port}/demo.html`, directory: path.join(artifacts, j.id) });
}
const server = http.createServer(async (req, res) => {
  // Log only fixed categories, never credentials, payloads, or query parameters.
  const requestPath = req.url.split('?')[0];
  const category = requestPath === '/api/session' ? 'session' : requestPath === '/api/health' ? 'health' : requestPath.startsWith('/api/jobs') ? 'jobs' : 'other';
  res.on('finish', () => {
    if (requestPath.startsWith('/api/') && (res.statusCode >= 400 || category === 'session')) {
      console.info(JSON.stringify({ event: 'api_response', endpoint: category, status: res.statusCode,
        reason: res.statusCode === 401 ? (publicAccess ? 'invalid_or_expired_session' : 'invalid_or_missing_token') : res.statusCode === 403 ? 'origin_or_host_denied' : res.statusCode < 400 ? (publicAccess ? 'visitor_session_ready' : 'token_verified') : 'request_failed' }));
    }
  });
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  const origin = req.headers.origin;
  const ownOrigin = publicAccess ? publicOrigin : `http://${req.headers.host}`;
  if (origin && origin !== ownOrigin && (publicAccess || !allowedOrigins.has(origin))) return json(res, 403, { error: 'Origin not allowed' });
  if (origin) { res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Vary', 'Origin'); }
  if (req.method === 'OPTIONS') { res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type'); res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE'); res.writeHead(204); return res.end(); }
  try {
    const url = new URL(req.url, ownOrigin);
    if (!publicAccess && !token && !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) return json(res, 403, { error: 'Local server requires a loopback hostname' });
    if (url.pathname === '/api/health') return json(res, 200, { ready: true, access, revision, authentication: !publicAccess && Boolean(token), ai: !publicAccess && Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_MODEL) });
    if (url.pathname.startsWith('/api/')) {
      let visitor;
      if (publicAccess) {
        if (!['GET', 'HEAD'].includes(req.method) && (origin !== publicOrigin || req.headers['content-type']?.split(';')[0].trim() !== 'application/json')) return json(res, 403, { error: 'Same-origin JSON requests are required.' });
        visitor = visitors.get(req);
        if (url.pathname === '/api/session' && req.method === 'POST') {
          const result = visitors.create(req, res);
          return result.error ? limited(res, result) : json(res, 200, visitors.info(result.session));
        }
        if (!visitor) return json(res, 401, { error: 'Visitor session expired. Reconnect to continue.' });
      } else if (token && !equal(req.headers.authorization || '', `Bearer ${token}`)) return json(res, 401, { error: 'Enter a valid backend access token in Connection.' });
      if (url.pathname === '/api/session' && req.method === 'GET') return json(res, 200, visitor ? visitors.info(visitor) : { authenticated: true });
      if (url.pathname === '/api/jobs' && req.method === 'GET' && publicAccess) {
        cleanup();
        return json(res, 200, [...jobs.values()].filter(j => j.owner === visitor.id).map(publicJob));
      }
      if (url.pathname === '/api/jobs' && req.method === 'POST') {
        let body = ''; for await (const chunk of req) { body += chunk; if (body.length > 4096) return json(res, 413, { error: 'Request too large' }); }
        let options; try { options = JSON.parse(body); } catch { return json(res, 400, { error: 'Invalid JSON' }); }
        if (!options || !['plan', 'generate', 'run', 'heal'].includes(options.mode) || !['healthy', 'renamed', 'broken'].includes(options.variant) || typeof options.task !== 'string' || !options.task.trim() || options.task.length > 120 || typeof options.ai !== 'boolean') return json(res, 400, { error: 'Invalid execution options' });
        if (publicAccess && options.ai) return json(res, 403, { error: 'AI analysis is unavailable for public visitors.' });
        if (options.ai && !(process.env.OPENAI_API_KEY && process.env.OPENAI_MODEL)) return json(res, 400, { error: 'AI requires OPENAI_API_KEY and OPENAI_MODEL on the backend.' });
        // Only these values reach the worker: no arbitrary URLs, commands, or code.
        options = { mode: options.mode, variant: options.variant, task: options.task, ai: options.ai };
        // Admission is synchronous after reading the body, so concurrent requests cannot overspend.
        cleanup();
        if (queue.length >= 4) return limited(res, { error: 'Queue is full. Try again after a run completes.' });
        if (visitor && [...jobs.values()].some(j => j.owner === visitor.id && running(j))) return limited(res, { error: 'You already have a running or queued job.' });
        if (visitor) { const error = visitors.admit(req, visitor); if (error) return limited(res, error); }
        if (jobs.size >= 50) { const oldest = [...jobs.values()].find(j => !running(j)); if (oldest) removeJob(oldest); }
        const j = { id: randomUUID(), owner: visitor?.id, options, status: 'queued', events: [], created: new Date().toISOString(), listeners: new Set() };
        jobs.set(j.id, j); queue.push(j); emit(j, { text: 'Job accepted' }); pump(); return json(res, 202, publicJob(j));
      }
      const match = url.pathname.match(/^\/api\/jobs\/([a-f0-9-]{36})(?:\/(events|artifact)\/?([^/]*))?$/);
      const j = match && jobs.get(match[1]);
      if (!j || (visitor && j.owner !== visitor.id)) return json(res, 404, { error: 'Job not found' });
      if (req.method !== 'GET' && !(req.method === 'DELETE' && !match[2])) return json(res, 405, { error: 'Method not allowed' });
      if (req.method === 'DELETE') {
        if (!['queued', 'running'].includes(j.status)) return json(res, 409, { error: 'Job has already finished' });
        j.status = 'cancelled';
        j.finished = Date.now();
        if (j.worker && active === j) stopWorker(j.worker); else { const i = queue.indexOf(j); if (i >= 0) queue.splice(i, 1); }
        emit(j, { text: 'Cancelled by user' });
        if (active !== j) { for (const listener of j.listeners) listener.end(); j.listeners.clear(); }
        return json(res, 200, publicJob(j));
      }
      if (match[2] === 'events') {
        if (j.listeners.size >= 5) return json(res, 429, { error: 'Too many streams' });
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Connection': 'keep-alive', 'X-Accel-Buffering': 'no' });
        res.write(`data: ${JSON.stringify(publicJob(j))}\n\n`);
        if (!['queued', 'running'].includes(j.status)) return res.end();
        j.listeners.add(res); const heartbeat = setInterval(() => res.write(': heartbeat\n\n'), 15000);
        const expiry = visitor && setTimeout(() => res.end(), Math.max(1, visitor.expires - Date.now()));
        res.on('close', () => { clearInterval(heartbeat); if (expiry) clearTimeout(expiry); j.listeners.delete(res); }); return;
      }
      if (match[2] === 'artifact') {
        const name = match[3];
        const types = { 'screenshot.png': 'image/png', 'trace.zip': 'application/zip', 'test.spec.ts': 'text/plain', 'report.json': 'application/json' };
        if (!Object.hasOwn(types, name)) return json(res, 404, { error: 'Artifact not found' });
        const bytes = await readFile(path.join(artifacts, j.id, name)); res.writeHead(200, { 'Content-Type': types[name] }); return res.end(bytes);
      }
      return json(res, 200, publicJob(j));
    }
    const files = { '/': 'index.html', '/index.html': 'index.html', '/app.js': 'app.js', '/style.css': 'style.css', '/demo.html': 'demo.html', '/demo.js': 'demo.js' };
    const file = files[url.pathname]; if (!file) return json(res, 404, { error: 'Not found' });
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] }); res.end(await readFile(path.join(root, 'public', file)));
  } catch (err) { if (!res.headersSent) json(res, err.code === 'ENOENT' ? 404 : 500, { error: err.code === 'ENOENT' ? 'Artifact not available' : 'Request failed' }); else res.end(); }
});
server.requestTimeout = 15000;
server.headersTimeout = 10000;
server.listen(port, host, () => console.log(`Skill Playground: http://${host}:${port}`));
function stop() { stopWorker(active?.worker); server.close(); setTimeout(() => process.exit(0), 6000).unref(); }
process.on('SIGTERM', stop); process.on('SIGINT', stop);
