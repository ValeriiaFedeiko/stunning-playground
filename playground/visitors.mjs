import { randomBytes, createHash } from 'node:crypto';
import { isIP } from 'node:net';

export const REQUEST_LIMIT = 35;
export const positive = (name, fallback) => {
  const value = Number(process.env[name] || fallback);
  if (!Number.isSafeInteger(value) || value < 1) throw Error(`${name} must be a positive integer`);
  return value;
};
export function createVisitors({ secure, trustRender = false, lifetime = 86400000, now = Date.now } = {}) {
  const sessions = new Map(), buckets = new Map();
  const cookieName = secure ? '__Host-playground' : 'playground-local';
  const digest = value => createHash('sha256').update(value).digest('hex');
  const failure = (message, until = now() + 60000) => ({ error: message, retryAfter: Math.max(1, Math.ceil((until - now()) / 1000)) });
  function sweep() {
    for (const [id, s] of sessions) if (s.expires <= now()) sessions.delete(id);
    for (const [key, b] of buckets) if (b.expires <= now()) buckets.delete(key);
  }
  function bucket(key) {
    let b = buckets.get(key);
    if (!b || b.expires <= now()) {
      if (!b && buckets.size >= 10000) return null;
      b = { count: 0, expires: now() + 3600000 }; buckets.set(key, b);
    }
    return b;
  }
  function client(req) {
    // Opt in only for a Render public web service behind its trusted proxy.
    const forwarded = req.headers['cf-connecting-ip'];
    const ip = trustRender && typeof forwarded === 'string' && isIP(forwarded) ? forwarded : req.socket.remoteAddress || 'unknown';
    return digest(ip);
  }
  function get(req) {
    const value = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
    if (!value || !/^[a-f0-9]{64}$/.test(value)) return undefined;
    const s = sessions.get(digest(value));
    return s && s.expires > now() ? s : undefined;
  }
  function info(s) { return { authenticated: true, limit: REQUEST_LIMIT, used: s.used, remaining: REQUEST_LIMIT - s.used, expires: s.expires }; }
  function create(req, res) {
    sweep();
    const existing = get(req); if (existing) return { session: existing };
    const b = bucket(`sessions:${client(req)}`);
    if (!b || b.count >= 10 || sessions.size >= 1000) return failure('Too many visitor sessions. Please try again later.', b?.expires);
    b.count++;
    const credential = randomBytes(32).toString('hex');
    const s = { id: digest(credential), used: 0, expires: now() + lifetime };
    sessions.set(s.id, s);
    res.setHeader('Set-Cookie', `${cookieName}=${credential}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${Math.ceil(lifetime / 1000)}${secure ? '; Secure' : ''}`);
    return { session: s };
  }
  function admit(req, s) {
    if (s.expires <= now()) return failure('Visitor session expired. Reconnect to continue.');
    if (s.used >= REQUEST_LIMIT) return failure('All 35 requests have been used. Your available results can still be viewed and downloaded.', s.expires);
    const ip = bucket(`jobs:${client(req)}`), global = bucket('jobs:global');
    if (!ip || !global || ip.count >= 100 || global.count >= 100) return failure('The playground is at its hourly capacity. Please try again later.', Math.max(ip?.expires || 0, global?.expires || 0));
    s.used++; ip.count++; global.count++;
    return null;
  }
  return { get, create, info, admit, sweep };
}
