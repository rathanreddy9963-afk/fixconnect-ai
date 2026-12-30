'use strict';
/**
 * FixConnect AI – web server (no npm dependencies; needs Node >= 22.5 for node:sqlite).
 *
 *   /                 Index.html (public homepage, with the existing login / sign-up panels)
 *   /customer         Customer portal   (customer session required)
 *   /technician       Technician portal (technician session required)
 *   /api/...          JSON API (see README.md)
 */
try { process.loadEnvFile(); } catch (_) { /* .env is optional */ }

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const { promisify } = require('node:util');
const { DatabaseSync } = require('node:sqlite');

const scrypt = promisify(crypto.scrypt);
const ROOT = __dirname;
const REPO = path.join(ROOT, '..', '..', '..');
const SRC = path.join(REPO, 'apps', 'frontend', 'src');
const PUBLIC = path.join(SRC, 'app');
const ASSETS = { // the only files the browser may load
  'lib/portal.js': path.join(SRC, 'lib', 'portal.js'),
  'features/customer/customer.js': path.join(SRC, 'features', 'customer', 'customer.js'),
  'features/technician/technician.js': path.join(SRC, 'features', 'technician', 'technician.js'),
  'lib/base.css': path.join(SRC, 'lib', 'base.css'),
  'components/nav.css': path.join(SRC, 'components', 'nav.css'),
  'components/buttons.css': path.join(SRC, 'components', 'buttons.css'),
  'components/accordion.css': path.join(SRC, 'components', 'accordion.css'),
  'components/footer.css': path.join(SRC, 'components', 'footer.css'),
  'features/landing/landing.css': path.join(SRC, 'features', 'landing', 'landing.css'),
  'lib/responsive.css': path.join(SRC, 'lib', 'responsive.css'),
  'features/auth/auth.css': path.join(SRC, 'features', 'auth', 'auth.css'),
  'components/accordion.js': path.join(SRC, 'components', 'accordion.js'),
  'lib/motion.js': path.join(SRC, 'lib', 'motion.js'),
  'features/landing/flow-lines.js': path.join(SRC, 'features', 'landing', 'flow-lines.js'),
  'features/auth/auth.js': path.join(SRC, 'features', 'auth', 'auth.js'),
  'media/hero.mp4': path.join(SRC, '..', 'public', 'media', 'hero.mp4'),
  'home-auth.js': path.join(SRC, 'features', 'auth', 'home-auth.js'),
  'portal-bridge.js': path.join(SRC, 'features', 'portal', 'portal-bridge.js'),
};
const ID_BASE = 4000; // booking n -> "SV-4000+n" (customer) / "FC-4000+n" (technician); avoids the portals' demo ids

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const bad = (m) => new HttpError(400, m);

/* ------------------------------------------------------------------ helpers */
const now = () => new Date().toISOString();
const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const digits = (s) => String(s).replace(/\D/g, '');
const normPhone = (s) => { const d = digits(s); return d.length > 10 ? d.slice(-10) : d; }; // "+91 98765 43210" == "9876543210"
const EMAIL_RE = /^\S+@\S+\.\S+$/;

function clean(v, min, max, label) {
  if (typeof v !== 'string') throw bad(`${label} is required.`);
  v = v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  if (v.length < min || v.length > max) throw bad(min === max ? `${label} is invalid.` : `${label} must be ${min}-${max} characters.`);
  return v;
}
function oneOf(v, list, label) {
  if (!list.includes(v)) throw bad(`${label} is invalid.`);
  return v;
}
function intIn(v, min, max, label) {
  if (typeof v === 'string' && /^\d+$/.test(v)) v = Number(v);
  if (!Number.isInteger(v) || v < min || v > max) throw bad(`${label} is invalid.`);
  return v;
}
const maskPhone = (p) => { const d = digits(p); return d.length >= 6 ? `•••••• ${d.slice(-4)}` : '••••••'; };
// Coarse area shown to technicians BEFORE they accept (full address is only revealed after).
// "street, building, locality, city PIN" -> locality; shorter addresses -> last part. Pincode stripped.
const areaOf = (addr) => {
  const parts = addr.split(',').map((x) => x.trim()).filter(Boolean);
  const pick = (parts.length >= 4 ? parts[parts.length - 2] : parts[parts.length - 1]) || addr;
  return pick.replace(/\d+/g, '').trim() || pick;
};
const sinceOf = (iso) => new Date(iso).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
const jsonForScript = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

async function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(pw, salt, 64);
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}
async function verifyPassword(pw, stored) {
  const [alg, s, k] = String(stored).split('$');
  if (alg !== 'scrypt') return false;
  const expected = Buffer.from(k, 'base64');
  const key = await scrypt(pw, Buffer.from(s, 'base64'), expected.length);
  return crypto.timingSafeEqual(key, expected);
}
const DUMMY_HASH = 'scrypt$AAAAAAAAAAAAAAAAAAAAAA==$' + Buffer.alloc(64).toString('base64');

/* ------------------------------------------------------------------ app factory */
function createApp(opts = {}) {
  const cfg = {
    port: Number(opts.port ?? process.env.PORT ?? 3000),
    dbPath: opts.dbPath ?? process.env.DB_PATH ?? path.join(REPO, 'data', 'fixconnect.db'),
    secureCookie: opts.secureCookie ?? (process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : process.env.NODE_ENV === 'production'),
    rememberDays: Number(process.env.SESSION_DAYS || 30),
  };

  if (cfg.dbPath !== ':memory:') fs.mkdirSync(path.dirname(cfg.dbPath), { recursive: true });
  const db = new DatabaseSync(cfg.dbPath);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  db.exec(fs.readFileSync(path.join(REPO, 'database', 'schema.sql'), 'utf8'));
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now());

  const q = {
    userById: db.prepare('SELECT * FROM users WHERE id = ?'),
    sessionUser: db.prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?'),
  };

  /* ---------------- sessions ---------------- */
  function parseCookies(req) {
    const out = {};
    for (const part of String(req.headers.cookie || '').split(';')) {
      const i = part.indexOf('=');
      if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
    }
    return out;
  }
  function currentUser(req) {
    const tok = parseCookies(req).fc_session;
    return tok ? q.sessionUser.get(sha256(tok), now()) || null : null;
  }
  function startSession(res, userId, remember) {
    const token = crypto.randomBytes(32).toString('base64url');
    const ttlMs = (remember ? cfg.rememberDays * 24 : 12) * 3600e3;
    db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?,?,?,?)')
      .run(sha256(token), userId, now(), new Date(Date.now() + ttlMs).toISOString());
    const attrs = ['fc_session=' + token, 'Path=/', 'HttpOnly', 'SameSite=Lax'];
    if (cfg.secureCookie) attrs.push('Secure');
    appendHeader(res, 'Set-Cookie', attrs.join('; '));
  }
  function endSession(req, res) {
    const tok = parseCookies(req).fc_session;
    if (tok) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(tok));
    appendHeader(res, 'Set-Cookie', 'fc_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' + (cfg.secureCookie ? '; Secure' : ''));
  }
  function appendHeader(res, k, v) {
    const prev = res.getHeader(k);
    res.setHeader(k, prev ? [].concat(prev, v) : v);
  }

  /* ---------------- login throttle (in-memory, per ip+account) ---------------- */
  const fails = new Map();
  const throttleKey = (req, role, id) => `${req.socket.remoteAddress}|${role}|${String(id).toLowerCase()}`;
  const isThrottled = (k) => { const f = fails.get(k); return !!f && f.until > Date.now() && f.n >= 8; };
  const noteFail = (k) => { const f = fails.get(k); fails.set(k, f && f.until > Date.now() ? { n: f.n + 1, until: f.until } : { n: 1, until: Date.now() + 10 * 60e3 }); };
  setInterval(() => { const t = Date.now(); for (const [k, f] of fails) if (f.until < t) fails.delete(k); db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now()); }, 3600e3).unref();

  /* ---------------- serializers ---------------- */
  const portalOf = (role) => (role === 'technician' ? '/technician' : '/customer');
  const publicUser = (u) => ({ role: u.role, name: u.name, email: u.email, phone: u.phone, code: u.tech_code || null, skill: u.skill || null, since: sinceOf(u.created_at) });
  const messagesOf = (bookingId, viewerRole) =>
    db.prepare('SELECT id, sender_role, body, created_at FROM messages WHERE booking_id = ? ORDER BY id LIMIT 200').all(bookingId)
      .map((m) => ({ id: m.id, mine: m.sender_role === viewerRole, text: m.body, at: m.created_at }));

  const customerBooking = (b) => ({
    id: b.id, ref: 'SV-' + (ID_BASE + b.id), service: b.service, note: b.note, address: b.address, addressLabel: b.address_label,
    date: b.sched_date, time: b.sched_time, estimate: b.estimate, requestedTech: b.requested_tech, status: b.status, cancelled: !!b.cancelled,
    technician: b.tech_name ? { name: b.tech_name, code: b.tech_code } : null, updatedAt: b.updated_at, messages: messagesOf(b.id, 'customer'),
  });
  const technicianRequest = (b) => ({ id: b.id, ref: 'FC-' + (ID_BASE + b.id), service: b.service, area: b.area, date: b.sched_date, time: b.sched_time, estimate: b.estimate, note: b.note });
  const technicianJob = (b) => ({
    id: b.id, ref: 'FC-' + (ID_BASE + b.id), service: b.service, note: b.note, area: b.area, address: b.address,
    date: b.sched_date, time: b.sched_time, estimate: b.estimate, status: Math.max(0, b.status - 1), cancelled: !!b.cancelled,
    customer: { name: b.cust_name, phone: maskPhone(b.cust_phone) }, updatedAt: b.updated_at, messages: messagesOf(b.id, 'technician'),
  });
  const BOOKING_SELECT_C = 'SELECT b.*, t.name AS tech_name, t.tech_code FROM bookings b LEFT JOIN users t ON t.id = b.technician_id';
  const BOOKING_SELECT_T = 'SELECT b.*, c.name AS cust_name, c.phone AS cust_phone FROM bookings b JOIN users c ON c.id = b.customer_id';

  /* ---------------- API routes ---------------- */
  const routes = [];
  const route = (method, re, roleReq, fn) => routes.push({ method, re, roleReq, fn });

  // --- auth
  route('POST', /^\/api\/auth\/signup$/, null, async ({ body, res }) => {
    const role = oneOf(body.role, ['customer', 'technician'], 'Role');
    const name = clean(body.name, 2, 80, 'Name');
    const email = clean(body.email, 5, 254, 'Email').toLowerCase();
    if (!EMAIL_RE.test(email)) throw bad('Please enter a valid email address.');
    const phone = clean(body.phone, 7, 24, 'Phone');
    const phoneNorm = normPhone(phone);
    if (digits(phone).length < 7 || digits(phone).length > 15) throw bad('Please enter a valid phone number.');
    const pw = clean(body.password, 6, 128, 'Password');
    const skill = role === 'technician' ? clean(body.skill, 2, 40, 'Skill') : null;
    if (db.prepare('SELECT 1 FROM users WHERE role = ? AND (email = ? OR phone_norm = ?)').get(role, email, phoneNorm))
      throw new HttpError(409, 'An account with this email or phone already exists.');
    const hash = await hashPassword(pw);
    let id;
    try {
      id = Number(db.prepare('INSERT INTO users (role,name,email,phone,phone_norm,pw_hash,skill,created_at) VALUES (?,?,?,?,?,?,?,?)')
        .run(role, name, email, phone, phoneNorm, hash, skill, now()).lastInsertRowid);
    } catch (e) { if (/UNIQUE/.test(e.message)) throw new HttpError(409, 'An account with this email or phone already exists.'); throw e; }
    if (role === 'technician') db.prepare('UPDATE users SET tech_code = ? WHERE id = ?').run('TECH-' + (2000 + id), id);
    startSession(res, id, true);
    return [201, { ok: true, role, redirect: portalOf(role), user: publicUser(q.userById.get(id)) }];
  });

  route('POST', /^\/api\/auth\/login$/, null, async ({ body, req, res }) => {
    const role = oneOf(body.role, ['customer', 'technician'], 'Role');
    const id = clean(body.id, 3, 254, 'Email, phone or ID');
    const pw = typeof body.password === 'string' ? body.password : '';
    const key = throttleKey(req, role, id);
    if (isThrottled(key)) throw new HttpError(429, 'Too many attempts. Please wait a few minutes and try again.');
    let user;
    if (role === 'technician' && /^TECH-\d+$/i.test(id)) user = db.prepare('SELECT * FROM users WHERE role = ? AND tech_code = ?').get(role, id.toUpperCase());
    else if (id.includes('@')) user = db.prepare('SELECT * FROM users WHERE role = ? AND email = ?').get(role, id.toLowerCase());
    else user = db.prepare('SELECT * FROM users WHERE role = ? AND phone_norm = ?').get(role, normPhone(id));
    const ok = await verifyPassword(pw, user ? user.pw_hash : DUMMY_HASH);
    if (!user || !ok) { noteFail(key); throw new HttpError(401, 'Incorrect ID or password.'); }
    fails.delete(key);
    startSession(res, user.id, body.remember === true);
    return [200, { ok: true, role, redirect: portalOf(role), user: publicUser(user) }];
  });

  route('POST', /^\/api\/auth\/logout$/, null, async ({ req, res }) => { endSession(req, res); return [200, { ok: true }]; });
  route('GET', /^\/api\/auth\/me$/, null, async ({ user }) => [200, { user: user ? { ...publicUser(user), portal: portalOf(user.role) } : null }]);

  // --- customer
  route('GET', /^\/api\/customer\/bookings$/, 'customer', async ({ user }) =>
    [200, { bookings: db.prepare(BOOKING_SELECT_C + ' WHERE b.customer_id = ? ORDER BY b.id DESC LIMIT 100').all(user.id).map(customerBooking) }]);

  route('POST', /^\/api\/customer\/bookings$/, 'customer', async ({ user, body }) => {
    const service = clean(body.service, 2, 80, 'Service');
    const note = body.note == null || body.note === '' ? '' : clean(String(body.note), 0, 500, 'Description');
    const address = clean(body.address, 1, 300, 'Address');
    const label = body.addressLabel ? clean(String(body.addressLabel), 1, 30, 'Address label') : 'Home';
    const date = clean(body.date, 1, 30, 'Date');
    const time = clean(body.time, 1, 20, 'Time');
    const estimate = body.estimate == null ? 0 : intIn(body.estimate, 0, 1_000_000, 'Estimate');
    const tech = body.techName ? clean(String(body.techName), 0, 80, 'Technician') : '';
    const open = db.prepare('SELECT COUNT(*) AS n FROM bookings WHERE customer_id = ? AND cancelled = 0 AND status < 5').get(user.id).n;
    if (open >= 25) throw new HttpError(429, 'You have too many open requests. Please complete or cancel some first.');
    const t = now();
    const id = Number(db.prepare(`INSERT INTO bookings (customer_id,service,note,address_label,address,area,sched_date,sched_time,estimate,requested_tech,status,cancelled,created_at,updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,0,0,?,?)`).run(user.id, service, note, label, address, areaOf(address), date, time, estimate, tech, t, t).lastInsertRowid);
    return [201, { booking: customerBooking(db.prepare(BOOKING_SELECT_C + ' WHERE b.id = ?').get(id)) }];
  });

  const ownBooking = (user, idStr) => {
    const b = db.prepare('SELECT * FROM bookings WHERE id = ? AND customer_id = ?').get(Number(idStr), user.id);
    if (!b) throw new HttpError(404, 'Booking not found.');
    return b;
  };
  route('POST', /^\/api\/customer\/bookings\/(\d+)\/cancel$/, 'customer', async ({ user, params }) => {
    const b = ownBooking(user, params[0]);
    if (b.cancelled) return [200, { ok: true }];
    if (b.status >= 2) throw new HttpError(409, 'Free cancellation ends once the technician is on the way.');
    db.prepare('UPDATE bookings SET cancelled = 1, updated_at = ? WHERE id = ?').run(now(), b.id);
    return [200, { ok: true }];
  });
  route('POST', /^\/api\/customer\/bookings\/(\d+)\/reschedule$/, 'customer', async ({ user, params, body }) => {
    const b = ownBooking(user, params[0]);
    if (b.cancelled || b.status >= 2) throw new HttpError(409, 'This appointment can no longer be rescheduled.');
    db.prepare('UPDATE bookings SET sched_date = ?, sched_time = ?, updated_at = ? WHERE id = ?')
      .run(clean(body.date, 1, 30, 'Date'), clean(body.time, 1, 20, 'Time'), now(), b.id);
    return [200, { ok: true }];
  });
  route('POST', /^\/api\/customer\/bookings\/(\d+)\/messages$/, 'customer', async ({ user, params, body }) => {
    const b = ownBooking(user, params[0]);
    if (b.cancelled) throw new HttpError(409, 'This booking is cancelled.');
    return [201, { message: addMessage(b, user, clean(body.text, 1, 1000, 'Message')) }];
  });

  // --- technician
  route('GET', /^\/api\/technician\/jobs$/, 'technician', async ({ user }) => {
    const jobs = db.prepare(BOOKING_SELECT_T + ' WHERE b.technician_id = ? ORDER BY b.id DESC LIMIT 100').all(user.id).map(technicianJob);
    const requests = user.online
      ? db.prepare(`SELECT * FROM bookings b WHERE b.technician_id IS NULL AND b.status = 0 AND b.cancelled = 0
          AND NOT EXISTS (SELECT 1 FROM declines d WHERE d.booking_id = b.id AND d.technician_id = ?) ORDER BY b.id DESC LIMIT 50`).all(user.id).map(technicianRequest)
      : [];
    return [200, { online: !!user.online, requests, jobs, jobsTruncated: jobs.length >= 100 }];
  });
  route('PUT', /^\/api\/technician\/availability$/, 'technician', async ({ user, body }) => {
    if (typeof body.online !== 'boolean') throw bad('online must be true or false.');
    db.prepare('UPDATE users SET online = ? WHERE id = ?').run(body.online ? 1 : 0, user.id);
    return [200, { online: body.online }];
  });
  route('POST', /^\/api\/technician\/requests\/(\d+)\/accept$/, 'technician', async ({ user, params }) => {
    const id = Number(params[0]);
    if (!user.online) throw new HttpError(409, 'You are offline. Go online to accept requests.');
    const r = db.prepare('UPDATE bookings SET technician_id = ?, status = 1, updated_at = ? WHERE id = ? AND technician_id IS NULL AND status = 0 AND cancelled = 0')
      .run(user.id, now(), id); // single atomic statement: only one technician can win
    if (r.changes !== 1) throw new HttpError(409, 'This request was already taken or is no longer available.');
    return [200, { job: technicianJob(db.prepare(BOOKING_SELECT_T + ' WHERE b.id = ?').get(id)) }];
  });
  route('POST', /^\/api\/technician\/requests\/(\d+)\/decline$/, 'technician', async ({ user, params }) => {
    const b = db.prepare('SELECT id FROM bookings WHERE id = ? AND technician_id IS NULL').get(Number(params[0]));
    if (b) db.prepare('INSERT OR IGNORE INTO declines (booking_id, technician_id) VALUES (?,?)').run(b.id, user.id);
    return [200, { ok: true }];
  });
  const ownJob = (user, idStr) => {
    const b = db.prepare('SELECT * FROM bookings WHERE id = ? AND technician_id = ?').get(Number(idStr), user.id);
    if (!b) throw new HttpError(404, 'Job not found.');
    return b;
  };
  route('POST', /^\/api\/technician\/jobs\/(\d+)\/status$/, 'technician', async ({ user, params, body }) => {
    const b = ownJob(user, params[0]);
    const next = intIn(body.status, 0, 4, 'Status') + 1; // technician scale 0..4 -> booking scale 1..5
    if (b.cancelled) throw new HttpError(409, 'This job was cancelled by the customer.');
    if (next < b.status) throw new HttpError(409, 'Status can only move forward.');
    db.prepare('UPDATE bookings SET status = ?, updated_at = ? WHERE id = ?').run(next, now(), b.id);
    return [200, { ok: true, status: next - 1 }];
  });
  route('POST', /^\/api\/technician\/jobs\/(\d+)\/cancel$/, 'technician', async ({ user, params }) => {
    const b = ownJob(user, params[0]);
    if (b.status >= 5) throw new HttpError(409, 'Completed jobs cannot be cancelled.');
    db.prepare('UPDATE bookings SET technician_id = NULL, status = 0, updated_at = ? WHERE id = ?').run(now(), b.id); // back to the open pool
    db.prepare('INSERT OR IGNORE INTO declines (booking_id, technician_id) VALUES (?,?)').run(b.id, user.id);
    return [200, { ok: true }];
  });
  route('POST', /^\/api\/technician\/jobs\/(\d+)\/reschedule$/, 'technician', async ({ user, params, body }) => {
    const b = ownJob(user, params[0]);
    if (b.cancelled || b.status >= 5) throw new HttpError(409, 'This job can no longer be rescheduled.');
    db.prepare('UPDATE bookings SET sched_date = ?, sched_time = ?, updated_at = ? WHERE id = ?')
      .run(clean(body.date, 1, 30, 'Date'), clean(body.time, 1, 20, 'Time'), now(), b.id);
    return [200, { ok: true }];
  });
  route('POST', /^\/api\/technician\/jobs\/(\d+)\/messages$/, 'technician', async ({ user, params, body }) => {
    const b = ownJob(user, params[0]);
    if (b.cancelled) throw new HttpError(409, 'This job was cancelled.');
    return [201, { message: addMessage(b, user, clean(body.text, 1, 1000, 'Message')) }];
  });

  function addMessage(b, user, text) {
    const t = now();
    const id = Number(db.prepare('INSERT INTO messages (booking_id, sender_id, sender_role, body, created_at) VALUES (?,?,?,?,?)').run(b.id, user.id, user.role, text, t).lastInsertRowid);
    db.prepare('UPDATE bookings SET updated_at = ? WHERE id = ?').run(t, b.id);
    return { id, mine: true, text, at: t };
  }

  /* ---------------- request plumbing ---------------- */
  async function readJson(req) {
    const ct = String(req.headers['content-type'] || '');
    if (!ct.toLowerCase().startsWith('application/json')) throw new HttpError(415, 'Content-Type must be application/json.');
    let size = 0; const chunks = [];
    for await (const c of req) { size += c.length; if (size > 64 * 1024) throw new HttpError(413, 'Request too large.'); chunks.push(c); }
    if (!size) return {};
    try { const v = JSON.parse(Buffer.concat(chunks).toString('utf8')); if (v === null || typeof v !== 'object' || Array.isArray(v)) throw 0; return v; }
    catch { throw bad('Invalid JSON body.'); }
  }
  function sameOriginOrThrow(req) {
    const sfs = req.headers['sec-fetch-site'];
    if (sfs && !['same-origin', 'none'].includes(sfs)) throw new HttpError(403, 'Cross-site request blocked.');
    const o = req.headers.origin;
    if (o) { let host; try { host = new URL(o).host; } catch { throw new HttpError(403, 'Bad origin.'); } if (host !== req.headers.host) throw new HttpError(403, 'Cross-site request blocked.'); }
  }

  async function handleApi(req, res, pathname) {
    const method = req.method;
    let matched = null, params = null, pathKnown = false;
    for (const r of routes) {
      const m = r.re.exec(pathname);
      if (!m) continue;
      pathKnown = true;
      if (r.method === method) { matched = r; params = m.slice(1); break; }
    }
    if (!matched) throw pathKnown ? new HttpError(405, 'Method not allowed.') : new HttpError(404, 'Not found.');
    if (method !== 'GET') sameOriginOrThrow(req);
    const user = currentUser(req);
    if (matched.roleReq) {
      if (!user) throw new HttpError(401, 'Please log in.');
      if (user.role !== matched.roleReq) throw new HttpError(403, `This area is for ${matched.roleReq}s only.`);
    }
    const body = method === 'GET' ? {} : await readJson(req);
    const [status, payload] = await matched.fn({ req, res, user, body, params });
    sendJson(res, status, payload);
  }

  /* ---------------- pages & static files ---------------- */
  const cache = new Map();
  const readCached = (name) => {
    if (!cache.has(name)) cache.set(name, fs.readFileSync(path.join(PUBLIC, name)));
    return cache.get(name);
  };
  const indexEtag = () => (cache.has('__idxetag') ? cache.get('__idxetag') : (cache.set('__idxetag', '"' + sha256(readCached('Index.html')).slice(0, 16) + '"'), cache.get('__idxetag')));

  function sendJson(res, status, obj) {
    const body = Buffer.from(JSON.stringify(obj));
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': body.length, 'Cache-Control': 'no-store' });
    res.end(body);
  }
  function sendBuffer(req, res, status, type, buf, extra = {}) {
    const headers = { 'Content-Type': type, ...extra };
    const wantsGzip = /\bgzip\b/.test(String(req.headers['accept-encoding'] || '')) && buf.length > 1024 && /^(text|application\/(javascript|json))/.test(type);
    if (wantsGzip) { buf = zlib.gzipSync(buf, { level: buf.length > 1e6 ? 4 : 6 }); headers['Content-Encoding'] = 'gzip'; headers.Vary = 'Accept-Encoding'; }
    headers['Content-Length'] = buf.length;
    res.writeHead(status, headers);
    res.end(req.method === 'HEAD' ? undefined : buf);
  }
  const htmlPage = (title, bodyHtml) => `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} | FixConnect AI</title><style>body{font:300 16px/1.5 system-ui,sans-serif;background:#fbfaf8;color:#14213d;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px;text-align:center}a{display:inline-block;margin:8px;padding:11px 26px;border-radius:99px;background:#14213d;color:#fff;text-decoration:none}a.o{background:none;color:#14213d;border:1px solid #14213d}p{color:#6b7385;max-width:420px}</style></head><body><div>${bodyHtml}</div></body></html>`;

  const gzipCacheIndex = {};
  function serveIndex(req, res) {
    const etag = indexEtag();
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, { ETag: etag, 'Cache-Control': 'no-cache' }); return res.end(); }
    let buf = readCached('Index.html');
    const headers = { 'Content-Type': 'text/html; charset=utf-8', ETag: etag, 'Cache-Control': 'no-cache', Vary: 'Accept-Encoding' };
    if (/\bgzip\b/.test(String(req.headers['accept-encoding'] || ''))) {
      buf = gzipCacheIndex.buf || (gzipCacheIndex.buf = zlib.gzipSync(buf, { level: 6 }));
      headers['Content-Encoding'] = 'gzip';
    }
    headers['Content-Length'] = buf.length;
    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : buf);
  }

  const PORTALS = {
    customer: { file: 'Customer.html', profile: (u) => ({ n: u.name, ph: u.phone, em: u.email, id: 'CUST-' + (20000 + u.id), since: sinceOf(u.created_at) }) },
    technician: { file: 'Technician.html', profile: (u) => ({ n: u.name, ph: u.phone, em: u.email, id: u.tech_code, since: sinceOf(u.created_at), exp: '', bio: '' }) },
  };
  function servePortal(req, res, role) {
    const user = currentUser(req);
    if (!user) { res.writeHead(302, { Location: `/?login=${role}`, 'Cache-Control': 'no-store' }); return res.end(); }
    if (user.role !== role) {
      return sendBuffer(req, res, 403, 'text/html; charset=utf-8', Buffer.from(htmlPage('Access denied',
        `<h1 style="font-weight:200;text-transform:uppercase">${role} access only</h1><p>You are signed in as a ${user.role}. This area is separate.</p><a href="${portalOf(user.role)}">Go to my portal</a><a class="o" href="/">Home</a>`)), { 'Cache-Control': 'no-store' });
    }
    const P = PORTALS[role];
    let html = readCached(P.file).toString('utf8');
    const pre = `<script>window.__FC_ROLE=${jsonForScript(role)};window.__FC_USER=${jsonForScript(P.profile(user))};try{sessionStorage.setItem('fc_role',${jsonForScript(role)})}catch(e){}</script>`;
    html = html.replace(/<body[^>]*>/, (tag) => tag + pre).replace('</body>', () => '<script src="/assets/portal-bridge.js"></script></body>');
    sendBuffer(req, res, 200, 'text/html; charset=utf-8', Buffer.from(html), { 'Cache-Control': 'no-store' });
  }

  const MIME = { '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.mp4': 'video/mp4', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json; charset=utf-8' };
  function serveAsset(req, res, pathname) {
  const rel = decodeURIComponent(pathname.slice('/assets/'.length));
  const abs = Object.hasOwn(ASSETS, rel) ? ASSETS[rel] : null;
  if (!abs) return notFound(req, res);
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
    if (range && path.extname(abs) === '.mp4') {
      const data = fs.readFileSync(abs), from = Number(range[1]), to = Math.min(range[2] ? Number(range[2]) : data.length - 1, data.length - 1);
      if (from <= to) return sendBuffer(req, res, 206, 'video/mp4', data.subarray(from, to + 1), { 'Content-Range': `bytes ${from}-${to}/${data.length}`, 'Accept-Ranges': 'bytes' });
    }
    sendBuffer(req, res, 200, MIME[path.extname(abs)] || 'application/octet-stream', fs.readFileSync(abs), { 'Cache-Control': 'no-cache' });
  }
  const notFound = (req, res) => sendBuffer(req, res, 404, 'text/html; charset=utf-8', Buffer.from(htmlPage('Page not found',
    '<h1 style="font-weight:200;text-transform:uppercase">Page not found</h1><p>This page is not part of the supplied FixConnect AI files yet.</p><a href="/">Back to home</a>')));

  const SEC_HEADERS = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'same-origin',
    'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: https://images.unsplash.com; media-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  };

  async function onRequest(req, res) {
    for (const [k, v] of Object.entries(SEC_HEADERS)) res.setHeader(k, v);
    try {
      const { pathname } = new URL(req.url, 'http://localhost');
      if (pathname.startsWith('/api/')) return await handleApi(req, res, pathname);
      if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Method not allowed.');
      const p = pathname.toLowerCase();
      if (p === '/') return serveIndex(req, res);
      if (p === '/index.html') { res.writeHead(302, { Location: '/' + (new URL(req.url, 'http://x').search || '') }); return res.end(); } // canonical homepage URL (portals link to index.html)
      if (p === '/customer') return servePortal(req, res, 'customer');
      if (p === '/technician') return servePortal(req, res, 'technician');
      // the portals' own links / old file names: never serve the raw files, send people through the protected routes
      if (p === '/customer.html' || p === '/customer(2).html') { res.writeHead(302, { Location: '/customer' }); return res.end(); }
      if (p === '/technician.html' || p === '/technician_.html' || p === '/technician (2).html') { res.writeHead(302, { Location: '/technician' }); return res.end(); }
      if (pathname.startsWith('/assets/')) return serveAsset(req, res, pathname);
      return notFound(req, res);
    } catch (err) {
      const status = err instanceof HttpError ? err.status : 500;
      if (status === 500) console.error(err);
      if (req.url.startsWith('/api/')) return sendJson(res, status, { error: status === 500 ? 'Something went wrong on our side.' : err.message });
      res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(status === 500 ? 'Server error' : err.message);
    }
  }

  const server = http.createServer(onRequest);
  return {
    server, db, cfg,
    listen: () => new Promise((resolve) => server.listen(cfg.port, () => resolve(server.address().port))),
    close: () => new Promise((resolve) => { server.close(() => { db.close(); resolve(); }); server.closeAllConnections?.(); }),
  };
}

if (require.main === module) {
  const app = createApp();
  app.listen().then((port) => console.log(`FixConnect AI running at http://localhost:${port}`));
}
module.exports = { createApp };
