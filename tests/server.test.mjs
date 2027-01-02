/* Server tests against a fake Jellyfin. No real Jellyfin is ever contacted. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import net from 'node:net';
import http from 'node:http';
import { startFake } from './jellyfin-fake.mjs';

const APP = dirname(dirname(fileURLToPath(import.meta.url)));
const GOOD = { v: 2, seen: 123, best: 0, level: 1, heroes: {}, team: [], bag: [] };

const freePort = () => new Promise(done => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => done(p)); }); });

async function startServer({ dataDir, jellyfin } = {}) {
  const port = await freePort();
  const out = [];
  const child = spawn(process.execPath, ['server.mjs'], {
    cwd: APP,
    env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', DATA_DIR: dataDir || mkdtempSync(join(tmpdir(), 'party-')), ...(jellyfin ? { JELLYFIN_URL: jellyfin.url } : { JELLYFIN_URL: '' }) },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stdout.on('data', d => out.push(String(d)));
  child.stderr.on('data', d => out.push(String(d)));
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 100; i++) {
    try { const r = await fetch(base + '/api/health'); if (r.ok) return { child, port, base, dataDir, out }; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 50));
  }
  throw new Error('server did not start');
}

async function stopServer(s, keepData = false) {
  if (!s.child.exitCode && !s.child.killed) { s.child.kill('SIGTERM'); await new Promise(done => s.child.once('exit', done)); }
  if (!keepData) { try { s.dataDir && rmSync(s.dataDir, { recursive: true, force: true }); } catch { /* leave it */ } }
}

async function withServer(fn, opts = {}) {
  const jellyfin = await startFake(0);
  const dataDir = opts.dataDir || mkdtempSync(join(tmpdir(), 'party-'));
  const server = await startServer({ dataDir, jellyfin });
  try { await fn(jellyfin, server); } finally { await stopServer(server); await jellyfin.close(); }
}

async function req(base, method, path, { cookie, body, raw, headers = {} } = {}) {
  const r = await fetch(base + path, {
    method,
    headers: { ...(body || raw ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers },
    body: raw ?? (body ? JSON.stringify(body) : undefined),
  });
  const text = await r.text();
  let json = null; try { json = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, headers: r.headers, text, json };
}

const login = (base, username, password, extra = {}) => req(base, 'POST', '/api/login', { body: { username, password }, headers: { 'X-Game': '1', ...extra } });
const cookieOf = r => {
  const c = r.headers.get('set-cookie') || '';
  const m = c.match(/^party_session=([^;]+)/);
  assert.ok(m, `no session cookie in: ${c}`);
  return { cookie: `party_session=${m[1]}`, key: m[1], header: c };
};
const play = (base, cookie) => req(base, 'POST', '/api/play', { cookie, headers: { 'X-Game': '1' } });
const save = (base, cookie, lease, n, s = GOOD) => req(base, 'PUT', '/api/save', { cookie, body: { lease, n, save: s }, headers: { 'X-Game': '1' } });
const rawReq = (port, path, { method = 'GET', headers = {} } = {}) => new Promise((resolveP, reject) => {
  const r = http.request({ host: '127.0.0.1', port, path, method, headers }, res => {
    const parts = []; res.on('data', p => parts.push(p)); res.on('end', () => resolveP({ status: res.statusCode, headers: res.headers, text: Buffer.concat(parts).toString('utf8') }));
  });
  r.on('error', reject); r.end();
});

test('right password: 200, name, HttpOnly SameSite=Lax cookie, Secure only over https, Jellyfin token ended', async () => {
  await withServer(async (jellyfin, s) => {
    const r = await login(s.base, 'ANNA', 'moon');
    assert.equal(r.status, 200, r.text);
    assert.equal(r.json.user.name, 'Anna');
    const { header } = cookieOf(r);
    assert.match(header, /HttpOnly/); assert.match(header, /SameSite=Lax/); assert.doesNotMatch(header, /Secure/);
    const https = await login(s.base, 'anna', 'moon', { 'X-Forwarded-Proto': 'https' });
    assert.equal(https.status, 200, https.text);
    assert.match(cookieOf(https).header, /; Secure/);
    await new Promise(r => setTimeout(r, 150));
    assert.ok(jellyfin.calls.some(c => c.method === 'POST' && c.path === '/Sessions/Logout' && c.header.includes('Token=')), 'no /Sessions/Logout call');
  });
});

test('wrong password: 401, no cookie; after 6 wrong ones the right one gives 429, ben still works', async () => {
  await withServer(async (jellyfin, s) => {
    for (let i = 0; i < 6; i++) {
      const r = await login(s.base, 'anna', 'wrong');
      assert.equal(r.status, 401, `wrong attempt ${i + 1}: ${r.text}`);
      assert.equal(r.headers.get('set-cookie'), null, 'a cookie was set for a wrong password');
    }
    const blocked = await login(s.base, 'anna', 'moon');
    assert.equal(blocked.status, 429, blocked.text);
    assert.equal((await login(s.base, 'ben', 'star')).status, 200, 'ben could not log in');
  });
});

test('Quick Connect: waiting, then logged in, id cannot be reused, unknown id 410, off gives 409', async () => {
  await withServer(async (jellyfin, s) => {
    const start = await req(s.base, 'POST', '/api/quick', { body: {}, headers: { 'X-Game': '1' } });
    assert.equal(start.status, 200, start.text);
    assert.match(start.json.code, /^\d{6}$/);
    const waiting = await req(s.base, 'POST', '/api/quick/check', { body: { id: start.json.id }, headers: { 'X-Game': '1' } });
    assert.equal(waiting.status, 200, waiting.text);
    assert.equal(waiting.json.waiting, true);
    jellyfin.approve(start.json.code);
    const done = await req(s.base, 'POST', '/api/quick/check', { body: { id: start.json.id }, headers: { 'X-Game': '1' } });
    assert.equal(done.status, 200, done.text);
    assert.equal(done.json.user.name, 'Anna');
    cookieOf(done);
    const again = await req(s.base, 'POST', '/api/quick/check', { body: { id: start.json.id }, headers: { 'X-Game': '1' } });
    assert.equal(again.status, 410, again.text);
    const unknown = await req(s.base, 'POST', '/api/quick/check', { body: { id: 'no-such-id' }, headers: { 'X-Game': '1' } });
    assert.equal(unknown.status, 410, unknown.text);
  });
  await withServer(async (jellyfin, s) => {
    jellyfin.setQuick(false);
    const off = await req(s.base, 'POST', '/api/quick', { body: {}, headers: { 'X-Game': '1' } });
    assert.equal(off.status, 409, off.text);
  });
});

test('Jellyfin down: 502 with a readable message, logged-in players can still load and save', async () => {
  await withServer(async (jellyfin, s) => {
    const { cookie } = cookieOf(await login(s.base, 'anna', 'moon'));
    const first = await play(s.base, cookie);
    assert.equal(first.status, 200, first.text);
    jellyfin.setDown(true);
    const down = await login(s.base, 'ben', 'star');
    assert.equal(down.status, 502, down.text);
    assert.match(down.json.error, /Jellyfin/, `unreadable 502 message: ${down.text}`);
    const again = await play(s.base, cookie);
    assert.equal(again.status, 200, again.text);
    const saved = await save(s.base, cookie, again.json.lease, 1);
    assert.equal(saved.status, 200, saved.text);
    assert.equal(saved.json.rev, 1);
    jellyfin.setDown(false);
  });
});

test('saving: play then save then play gives the same save back, rev +1, lower or equal n changes nothing', async () => {
  await withServer(async (jellyfin, s) => {
    const { cookie } = cookieOf(await login(s.base, 'anna', 'moon'));
    const first = await play(s.base, cookie);
    assert.equal(first.json.save, null);
    assert.equal(first.json.rev, 0);
    const saved = await save(s.base, cookie, first.json.lease, 1, { ...GOOD, level: 7, best: 3 });
    assert.equal(saved.status, 200, saved.text);
    assert.equal(saved.json.rev, 1);
    const stale = await save(s.base, cookie, first.json.lease, 1, { ...GOOD, level: 99 });
    assert.equal(stale.status, 200, stale.text);
    assert.equal(stale.json.rev, 1, 'equal n changed the rev');
    const second = await play(s.base, cookie);
    assert.deepEqual(second.json.save, { ...GOOD, level: 7, best: 3 });
    assert.equal(second.json.rev, 1);
  });
});

test('two devices: a second play makes the first device save give 409 and changes nothing', async () => {
  await withServer(async (jellyfin, s) => {
    const { cookie } = cookieOf(await login(s.base, 'anna', 'moon'));
    const first = await play(s.base, cookie);
    const second = await play(s.base, cookie);
    assert.notEqual(first.json.lease, second.json.lease);
    const stale = await save(s.base, cookie, first.json.lease, 1);
    assert.equal(stale.status, 409, stale.text);
    const current = await save(s.base, cookie, second.json.lease, 1);
    assert.equal(current.status, 200, current.text);
    assert.equal(current.json.rev, 1);
  });
});

test('two users never see each other; no, made-up or logged-out cookie gives 401 for play, save and reset', async () => {
  await withServer(async (jellyfin, s) => {
    const anna = cookieOf(await login(s.base, 'anna', 'moon')).cookie;
    const ben = cookieOf(await login(s.base, 'ben', 'star')).cookie;
    const pa = await play(s.base, anna);
    assert.equal((await save(s.base, anna, pa.json.lease, 1, { ...GOOD, level: 5 })).status, 200);
    const pb = await play(s.base, ben);
    assert.equal(pb.json.save, null, 'ben saw anna progress');
    assert.equal(pb.json.user.name, 'Ben');
    for (const cookie of [undefined, 'party_session=made-up']) {
      assert.equal((await play(s.base, cookie)).status, 401, `play with ${cookie || 'no cookie'}`);
      assert.equal((await req(s.base, 'PUT', '/api/save', { cookie, body: { lease: 'x', n: 1, save: GOOD }, headers: { 'X-Game': '1' } })).status, 401, `save with ${cookie || 'no cookie'}`);
      assert.equal((await req(s.base, 'POST', '/api/reset', { cookie, body: { lease: 'x' }, headers: { 'X-Game': '1' } })).status, 401, `reset with ${cookie || 'no cookie'}`);
    }
    assert.equal((await req(s.base, 'POST', '/api/logout', { cookie: anna, headers: { 'X-Game': '1' } })).status, 200);
    assert.equal((await play(s.base, anna)).status, 401, 'logged-out cookie still works');
  });
});

test('nonsense saves give 400 or 413 and change nothing', async () => {
  await withServer(async (jellyfin, s) => {
    const { cookie } = cookieOf(await login(s.base, 'anna', 'moon'));
    const p = await play(s.base, cookie);
    const variants = [
      { ...GOOD, heroes: undefined },
      { ...GOOD, level: -1 },
      { ...GOOD, best: 'text' },
      { ...GOOD, heroes: { x: 'y'.repeat(410_000) } },
    ];
    for (const bad of variants) {
      const r = await save(s.base, cookie, p.json.lease, 1, bad);
      assert.ok([400, 413].includes(r.status), `bad save gave ${r.status}: ${r.text}`);
    }
    const broken = await req(s.base, 'PUT', '/api/save', { cookie, raw: '{broken json', headers: { 'X-Game': '1' } });
    assert.ok([400, 413].includes(broken.status), `broken JSON gave ${broken.status}`);
    const after = await play(s.base, cookie);
    assert.equal(after.json.rev, 0, 'a nonsense save changed the rev');
    assert.equal(after.json.save, null, 'a nonsense save was stored');
  });
});

test('writing without X-Game: 1 gives 403', async () => {
  await withServer(async (jellyfin, s) => {
    const { cookie } = cookieOf(await login(s.base, 'anna', 'moon'));
    assert.equal((await req(s.base, 'POST', '/api/play', { cookie })).status, 403);
    assert.equal((await req(s.base, 'POST', '/api/login', { body: { username: 'anna', password: 'moon' } })).status, 403);
    assert.equal((await req(s.base, 'POST', '/api/logout', { cookie })).status, 403);
    assert.equal((await req(s.base, 'PUT', '/api/save', { cookie, body: { lease: 'x', n: 1, save: GOOD } })).status, 403);
  });
});

test('restart keeps sessions and progress; reset removes progress and leaves one backup', async () => {
  const dataDir = mkdtempSync(join(tmpdir(), 'party-'));
  const jellyfin = await startFake(0);
  try {
    const first = await startServer({ dataDir, jellyfin });
    const { cookie } = cookieOf(await login(first.base, 'anna', 'moon'));
    const p = await play(first.base, cookie);
    assert.equal((await save(first.base, cookie, p.json.lease, 1, { ...GOOD, level: 9, best: 4 })).status, 200);
    await stopServer(first, true);
    const second = await startServer({ dataDir, jellyfin });
    try {
      const again = await play(second.base, cookie);
      assert.equal(again.status, 200, again.text);
      assert.equal(again.json.save.level, 9, 'progress lost across restart');
      assert.equal(again.json.rev, 1);
      const reset = await req(second.base, 'POST', '/api/reset', { cookie, body: { lease: again.json.lease }, headers: { 'X-Game': '1' } });
      assert.equal(reset.status, 200, reset.text);
      const after = await play(second.base, cookie);
      assert.equal(after.json.save, null, 'reset did not remove the progress');
      assert.equal(after.json.rev, 2);
    } finally { await stopServer(second, true); }
    const { DatabaseSync } = await import('node:sqlite');
    const db = new DatabaseSync(join(dataDir, 'game.db'));
    const rows = db.prepare("SELECT COUNT(*) AS n FROM backups WHERE user = 'anna-id'").get();
    assert.equal(rows.n, 1, `expected one backup, found ${rows.n}`);
    assert.equal(db.prepare("SELECT data FROM saves WHERE user = 'anna-id'").get().data, null);
    db.close();
  } finally { await jellyfin.close(); try { rmSync(dataDir, { recursive: true, force: true }); } catch { /* leave it */ } }
});

test('files: every page, 304 with a matching ETag, 404 for missing .js and .webp, nothing outside the list', async () => {
  await withServer(async (jellyfin, s) => {
    for (const page of ['/', '/index.html', '/picker.html', '/idle.html', '/idle/main.js', '/sprites/knight/idle.webp']) {
      const r = await fetch(s.base + page);
      assert.equal(r.status, 200, `${page} gave ${r.status}`);
      await r.arrayBuffer();
    }
    const first = await rawReq(s.port, '/index.html');
    assert.ok(first.headers.etag, 'no ETag on /index.html');
    const cached = await rawReq(s.port, '/index.html', { headers: { 'If-None-Match': first.headers.etag } });
    assert.equal(cached.status, 304, `matching ETag gave ${cached.status}`);
    assert.equal((await rawReq(s.port, '/no-such.js')).status, 404);
    assert.equal((await rawReq(s.port, '/sprites/no-such.webp')).status, 404);
    const probes = ['/server.mjs', '/Dockerfile', '/idle/tests/rules.test.mjs', '/../README.md', '/%2e%2e/README.md', '/..%2fREADME.md'];
    const local = { '/server.mjs': 'server.mjs', '/Dockerfile': 'Dockerfile', '/idle/tests/rules.test.mjs': 'idle/tests/rules.test.mjs', '/../README.md': 'README.md', '/%2e%2e/README.md': 'README.md', '/..%2fREADME.md': 'README.md' };
    for (const path of probes) {
      const r = await rawReq(s.port, path);
      assert.ok(!r.text.includes('Jellyfin did not answer') && !r.text.includes('FROM node:24-alpine') && !r.text.includes('tests/rules'), `${path} leaked a file: ${r.text.slice(0, 80)}`);
      assert.notEqual(r.text, readFileSync(join(APP, local[path]), 'utf8'), `${path} returned the file itself`);
    }
  });
});

test('without JELLYFIN_URL: /api/me says login: false, pages work, login gives 503', async () => {
  const dataDir = mkdtempSync(join(tmpdir(), 'party-'));
  const server = await startServer({ dataDir });
  try {
    const me = await fetch(server.base + '/api/me');
    assert.equal(me.status, 200, 'me failed');
    assert.equal((await me.json()).login, false);
    assert.equal((await fetch(server.base + '/index.html')).status, 200);
    const r = await req(server.base, 'POST', '/api/login', { body: { username: 'anna', password: 'moon' }, headers: { 'X-Game': '1' } });
    assert.equal(r.status, 503, r.text);
  } finally { await stopServer(server); }
});

test('secrets: passwords, Jellyfin tokens and the session key appear nowhere in the database or server output', async () => {
  await withServer(async (jellyfin, s) => {
    const anna = cookieOf(await login(s.base, 'anna', 'moon'));
    const ben = cookieOf(await login(s.base, 'ben', 'star'));
    const p = await play(s.base, anna.cookie);
    assert.equal((await save(s.base, anna.cookie, p.json.lease, 1)).status, 200);
    const tokens = [...new Set(jellyfin.calls.map(c => c.header.match(/Token="([^"]+)"/)?.[1]).filter(Boolean))];
    assert.ok(tokens.length >= 2, `expected Jellyfin tokens in calls, got ${tokens.length}`);
    const dbText = readFileSync(join(s.dataDir, 'game.db')).toString('utf8');
    const printed = s.out.join('');
    for (const secret of ['moon', 'star', ...tokens, anna.key, ben.key]) {
      assert.ok(!dbText.includes(secret), `secret ${secret} is in the database file`);
      assert.ok(!printed.includes(secret), `secret ${secret} was printed by the server`);
    }
  });
});
