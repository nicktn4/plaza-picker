/* Hands out the games, checks logins with Jellyfin, and keeps the progress of everyone who logs in.
   Passwords are passed on to Jellyfin and never stored or logged. Needs Node 22.13 or newer and nothing else.
   Settings: PORT, DATA_DIR, JELLYFIN_URL (without it there is only guest play), NEED_MOUNT=1 (in Docker: no login unless DATA_DIR is a real folder outside the container). */
import http from 'node:http';
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync, readdirSync, statSync, mkdirSync, accessSync, constants } from 'node:fs';
import { dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url)), PORT = Number(process.env.PORT || 5693), HOST = process.env.HOST || undefined, DATA = process.env.DATA_DIR || join(HERE, '..', 'data'), JELLYFIN = (process.env.JELLYFIN_URL || '').replace(/\/+$/, '');
const COOKIE = 'party_session', DAY = 864e5, STAY = 90 * DAY, MAX_BODY = 400_000, BACKUPS = 20;
const PAGES = ['index.html', 'title.js', 'account.js', 'picker.html', 'idle.html'], FOLDERS = ['idle', 'sprites', 'plaza', 'fonts'];
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };

/* ---- Files ---- only what is on this list can ever be sent */
const files = new Map();
const add = path => { if (TYPES[extname(path)]) files.set('/' + path, { path: join(HERE, path), time: -1 }); };
const walk = folder => { for (const e of readdirSync(join(HERE, folder), { withFileTypes: true })) { const path = `${folder}/${e.name}`; if (e.isDirectory()) { if (e.name !== 'tests') walk(path); } else add(path); } };
PAGES.forEach(add); FOLDERS.forEach(walk);
function sendFile(req, res, path) {
  let f = files.get(path === '/' ? '/index.html' : path); if (!f && !extname(path)) f = files.get('/index.html'); if (!f) return send(res, 404, { error: 'not found' });
  const time = statSync(f.path).mtimeMs; if (time !== f.time) { f.body = readFileSync(f.path); f.tag = `"${createHash('sha1').update(f.body).digest('base64url')}"`; f.time = time; }
  const art = /\.(webp|woff2)$/.test(f.path), head = { ETag: f.tag, 'Cache-Control': art ? 'max-age=86400' : 'no-cache' }; // pages and scripts are always checked, so nobody plays with half an update
  if (req.headers['if-none-match'] === f.tag) { res.writeHead(304, head); return res.end(); }
  res.writeHead(200, { ...head, 'Content-Type': TYPES[extname(f.path)], 'Content-Length': f.body.length }); res.end(req.method === 'HEAD' ? undefined : f.body);
}

/* ---- Database ---- */
let db = null, why = '';
if (!JELLYFIN) why = 'JELLYFIN_URL is not set';
else try {
  if (process.env.NEED_MOUNT === '1' && !readFileSync('/proc/self/mountinfo', 'utf8').split('\n').some(l => l.split(' ')[4] === DATA)) throw new Error(`${DATA} is not a folder on the host, so progress would be lost with every update. Add a volume for it.`);
  mkdirSync(DATA, { recursive: true }); accessSync(DATA, constants.W_OK);
  const { DatabaseSync } = await import('node:sqlite'); db = new DatabaseSync(join(DATA, 'game.db'));
  db.exec(`PRAGMA busy_timeout = 4000;
    CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT NOT NULL, created INTEGER NOT NULL, seen INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, user TEXT NOT NULL, seen INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS saves (user TEXT PRIMARY KEY, rev INTEGER NOT NULL, lease TEXT NOT NULL, n INTEGER NOT NULL, at INTEGER NOT NULL, level INTEGER NOT NULL, best INTEGER NOT NULL, data TEXT);
    CREATE TABLE IF NOT EXISTS backups (id INTEGER PRIMARY KEY, user TEXT NOT NULL, day TEXT NOT NULL, at INTEGER NOT NULL, data TEXT NOT NULL);`);
  db.prepare('DELETE FROM sessions WHERE seen < ?').run(Date.now() - STAY);
} catch (e) { db = null; why = e.code === 'EACCES' ? `${DATA} can't be written to. On the host, give that folder to user 1000.` : e.message; }
const one = (sql, ...a) => db.prepare(sql).get(...a), run = (sql, ...a) => db.prepare(sql).run(...a);

/* ---- Jellyfin ---- */
async function jellyfin(path, { method = 'GET', body, token, device = 'game' } = {}) {
  const auth = `MediaBrowser Client="Idle Party RPG", Device="Web browser", DeviceId="${device}", Version="1.0"${token ? `, Token="${token}"` : ''}`; let r;
  try { r = await fetch(JELLYFIN + path, { method, redirect: 'manual', signal: AbortSignal.timeout(10_000), headers: { Authorization: auth, Accept: 'application/json', ...(body && { 'Content-Type': 'application/json' }) }, body: body && JSON.stringify(body) }); }
  catch (e) { console.error('Jellyfin did not answer:', e.cause?.code || e.name); throw new Oops(502, 'Jellyfin is not answering right now. Try again in a minute, or play as a guest.'); }
  const text = await r.text(); let data = null; try { data = JSON.parse(text); } catch { /* not every answer has a body */ } return { status: r.status, data };
}
let quick = { on: false, at: 0 };
async function quickOn() { if (Date.now() - quick.at > 30_000) { let on = false; try { on = (await jellyfin('/QuickConnect/Enabled')).data === true; } catch { /* stays off */ } quick = { on, at: Date.now() }; } return quick.on; }
function welcome(req, res, answer, device) { // a good answer from Jellyfin becomes a session of our own; the Jellyfin one is ended at once
  const { User: u, AccessToken: token } = answer.data || {}; if (answer.status !== 200 || !u?.Id || !u?.Name) { console.error('Unexpected answer from Jellyfin:', answer.status); throw new Oops(502, 'Jellyfin gave an answer the game does not understand.'); }
  if (token) jellyfin('/Sessions/Logout', { method: 'POST', token, device }).catch(() => {});
  const key = randomBytes(32).toString('base64url'), now = Date.now(), id = String(u.Id), name = String(u.Name).slice(0, 60);
  run('INSERT INTO users VALUES (?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET name = excluded.name, seen = excluded.seen', id, name, now, now); run('INSERT INTO sessions VALUES (?, ?, ?)', hash(key), id, now);
  cookie(req, res, key, STAY / 1000); send(res, 200, { user: { id: shortId(id), name } });
}

/* ---- Who is asking ---- */
const hash = s => createHash('sha256').update(s).digest('hex'), shortId = id => hash('player' + id).slice(0, 12);
const keyOf = req => (req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1);
function cookie(req, res, value, age) { const safe = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''; res.setHeader('Set-Cookie', `${COOKIE}=${value}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Lax${safe}`); }
function who(req) {
  const key = db && keyOf(req); if (!key) return null; const row = one('SELECT s.hash, s.seen, u.id, u.name FROM sessions s JOIN users u ON u.id = s.user WHERE s.hash = ?', hash(key)); if (!row || row.seen < Date.now() - STAY) return null;
  if (row.seen < Date.now() - DAY) run('UPDATE sessions SET seen = ? WHERE hash = ?', Date.now(), row.hash); return row;
}
const need = req => { const u = who(req); if (!u) throw new Oops(401, 'You are not logged in.'); return u; };
const tries = new Map(); // wrong passwords, and how often codes are asked for
function limit(key, most, span, count = true) { const now = Date.now(), list = (tries.get(key) || []).filter(t => t > now - span); if (list.length >= most) throw new Oops(429, 'Too many tries. Wait a few minutes, then try again.'); if (count) list.push(now); tries.set(key, list); if (tries.size > 5000) tries.clear(); }

/* ---- Requests ---- */
class Oops extends Error { constructor(status, text, more) { super(text); this.status = status; this.more = more; } }
function send(res, status, data) { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(data)); }
async function read(req) { let size = 0; const parts = []; for await (const p of req) { if ((size += p.length) > MAX_BODY) throw new Oops(413, 'That is too big.'); parts.push(p); } try { const b = JSON.parse(Buffer.concat(parts).toString('utf8') || '{}'); if (b && typeof b === 'object') return b; } catch { /* below */ } throw new Oops(400, 'That could not be read.'); }
const whole = (x, lo, hi) => Number.isInteger(x) && x >= lo && x <= hi;
const good = s => s && typeof s === 'object' && whole(s.v, 2, 999) && whole(s.best, 0, 1e6) && whole(s.level, 1, 1e5) && Number.isFinite(s.seen) && s.heroes && typeof s.heroes === 'object' && Array.isArray(s.team) && Array.isArray(s.bag);
function backup(user, day) { const old = one('SELECT data FROM saves WHERE user = ?', user); if (!old?.data) return; run('INSERT INTO backups (user, day, at, data) VALUES (?, ?, ?, ?)', user, day, Date.now(), old.data); run('DELETE FROM backups WHERE user = ? AND id NOT IN (SELECT id FROM backups WHERE user = ? ORDER BY id DESC LIMIT ?)', user, user, BACKUPS); }
const waiting = new Map(); // Quick Connect codes that are not approved yet

const api = {
  'GET /api/health': (req, res) => send(res, 200, { ok: true }),
  'GET /api/me': async (req, res) => { const u = who(req), p = u && one('SELECT level, best FROM saves WHERE user = ? AND data IS NOT NULL', u.id); send(res, 200, { login: !!db, quick: !!db && !u && await quickOn(), user: u ? { id: shortId(u.id), name: u.name } : null, progress: p || null }); },
  'POST /api/login': async (req, res) => {
    const b = await read(req), name = String(b.username ?? '').trim(), pw = String(b.password ?? ''); if (!name || name.length > 200 || pw.length > 1000) throw new Oops(400, 'Type your Jellyfin username and password.');
    const key = 'pw ' + name.toLowerCase(); limit(key, 6, 6e5, false); limit('pw all', 80, 6e5, false); const device = 'game-' + randomBytes(8).toString('hex'), r = await jellyfin('/Users/AuthenticateByName', { method: 'POST', device, body: { Username: name, Pw: pw } });
    if (r.status === 401 || r.status === 403 || r.status === 400) { limit(key, 99, 6e5); limit('pw all', 999, 6e5); throw new Oops(401, 'Jellyfin does not accept that username and password.'); } tries.delete(key); welcome(req, res, r, device);
  },
  'POST /api/quick': async (req, res) => {
    limit('quick', 60, 6e5); if (!await quickOn()) throw new Oops(409, 'Quick Connect is switched off in Jellyfin.'); const device = 'game-' + randomBytes(8).toString('hex'), r = await jellyfin('/QuickConnect/Initiate', { method: 'POST', device });
    if (r.status !== 200 || !r.data?.Secret || !r.data?.Code) throw new Oops(502, 'Jellyfin did not give a code.'); const now = Date.now(); for (const [k, w] of waiting) if (w.until < now) waiting.delete(k); const id = randomBytes(24).toString('base64url'); waiting.set(id, { secret: r.data.Secret, device, until: now + 6e5 }); send(res, 200, { id, code: String(r.data.Code) });
  },
  'POST /api/quick/check': async (req, res) => {
    const id = String((await read(req)).id), w = waiting.get(id); if (!w || w.until < Date.now()) { waiting.delete(id); throw new Oops(410, 'That code has expired. Get a new one.'); }
    const r = await jellyfin('/QuickConnect/Connect?secret=' + encodeURIComponent(w.secret), { device: w.device }); if (r.status === 404) { waiting.delete(id); throw new Oops(410, 'That code has expired. Get a new one.'); } if (r.data?.Authenticated !== true) return send(res, 200, { waiting: true });
    if (!waiting.delete(id)) return send(res, 200, { waiting: true }); welcome(req, res, await jellyfin('/Users/AuthenticateWithQuickConnect', { method: 'POST', device: w.device, body: { Secret: w.secret } }), w.device);
  },
  'POST /api/logout': (req, res) => { const key = keyOf(req); if (db && key) run('DELETE FROM sessions WHERE hash = ?', hash(key)); cookie(req, res, '', 0); send(res, 200, {}); },
  'POST /api/play': (req, res) => { // this tab becomes the only one that may save
    const u = need(req), lease = randomBytes(12).toString('base64url'); run("INSERT INTO saves VALUES (?, 0, ?, 0, ?, 1, 0, NULL) ON CONFLICT (user) DO UPDATE SET lease = excluded.lease, n = 0", u.id, lease, Date.now());
    const k = one('SELECT rev, data FROM saves WHERE user = ?', u.id); send(res, 200, { user: { id: shortId(u.id), name: u.name }, lease, rev: k.rev, save: k.data ? JSON.parse(k.data) : null });
  },
  'PUT /api/save': async (req, res) => {
    const u = need(req), b = await read(req), k = one('SELECT rev, lease, n FROM saves WHERE user = ?', u.id); if (!k || k.lease !== b.lease) throw new Oops(409, 'The game is open somewhere else.'); if (!good(b.save) || !whole(b.n, 1, 1e9)) throw new Oops(400, 'That is not a save.');
    if (b.n <= k.n) return send(res, 200, { rev: k.rev }); // an older one that arrived late
    const day = new Date().toISOString().slice(0, 10); if (!one('SELECT 1 FROM backups WHERE user = ? AND day = ?', u.id, day)) backup(u.id, day);
    run('UPDATE saves SET rev = rev + 1, n = ?, at = ?, level = ?, best = ?, data = ? WHERE user = ?', b.n, Date.now(), b.save.level, b.save.best, JSON.stringify(b.save), u.id); send(res, 200, { rev: k.rev + 1 });
  },
  'POST /api/reset': async (req, res) => { const u = need(req), b = await read(req), k = one('SELECT lease FROM saves WHERE user = ?', u.id); if (!k || k.lease !== b.lease) throw new Oops(409, 'The game is open somewhere else.'); backup(u.id, 'before starting over'); run("UPDATE saves SET rev = rev + 1, lease = '', level = 1, best = 0, data = NULL WHERE user = ?", u.id); send(res, 200, {}); },
};
const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('X-Frame-Options', 'SAMEORIGIN'); res.setHeader('Referrer-Policy', 'no-referrer');
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path.startsWith('/api/')) {
      const f = api[`${req.method} ${path}`]; if (!f) throw new Oops(404, 'not found'); if (req.method !== 'GET' && req.headers['x-game'] !== '1') throw new Oops(403, 'This only works from the game itself.'); // other sites can't send that header
      if (!db && !/health|me$/.test(path)) throw new Oops(503, 'Logging in is switched off here.'); return await f(req, res);
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') throw new Oops(405, 'not allowed'); sendFile(req, res, path);
  } catch (e) { if (!(e instanceof Oops || e instanceof URIError)) console.error(e); if (res.headersSent) return res.destroy(); send(res, e.status || (e instanceof URIError ? 400 : 500), { error: e instanceof Oops ? e.message : 'Something went wrong.' }); }
});
server.listen(PORT, HOST, () => console.log(`The games are running on port ${server.address().port}. ${db ? `Login with Jellyfin is on, progress is kept in ${DATA}.` : `Login is off: ${why}`}`));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { server.close(() => { db?.close(); process.exit(0); }); server.closeAllConnections(); });
