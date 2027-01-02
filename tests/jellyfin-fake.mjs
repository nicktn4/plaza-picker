/* A pretend Jellyfin for server tests. No real Jellyfin is ever contacted. */
import http from 'node:http';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const USERS = { anna: { id: 'anna-id', name: 'Anna', pw: 'moon' }, ben: { id: 'ben-id', name: 'Ben', pw: 'star' } };

export function startFake(port = 0) {
  const calls = [];
  let quick = true, down = false, logins = 0;
  const pending = new Map(); // secret -> { code, approved }
  const server = http.createServer((req, res) => {
    if (down) { req.socket.destroy(); return; }
    const url = new URL(req.url, 'http://x');
    const header = req.headers.authorization || '';
    calls.push({ method: req.method, path: url.pathname, header });
    if (!header.startsWith('MediaBrowser ') || !['Client=', 'Device=', 'DeviceId=', 'Version='].every(s => header.includes(s))) {
      res.writeHead(400, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ error: 'bad Authorization header' }));
    }
    const body = async () => { const parts = []; for await (const p of req) parts.push(p); try { return JSON.parse(Buffer.concat(parts).toString('utf8') || '{}'); } catch { return {}; } };
    (async () => {
      if (req.method === 'POST' && url.pathname === '/Users/AuthenticateByName') {
        const b = await body(), user = USERS[String(b.Username ?? '').toLowerCase()];
        if (user && user.pw === b.Pw) { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ User: { Id: user.id, Name: user.name }, AccessToken: `token-${user.id}-${++logins}` })); }
        res.writeHead(401, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ error: 'wrong password' }));
      }
      if (req.method === 'GET' && url.pathname === '/QuickConnect/Enabled') {
        res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify(quick));
      }
      if (req.method === 'POST' && url.pathname === '/QuickConnect/Initiate') {
        const secret = randomBytes(16).toString('base64url'), code = String(100000 + Math.floor(Math.random() * 900000));
        pending.set(secret, { code, approved: false });
        res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ Secret: secret, Code: code }));
      }
      if (req.method === 'GET' && url.pathname === '/QuickConnect/Connect') {
        const p = pending.get(url.searchParams.get('secret') || '');
        if (!p) { res.writeHead(404, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ error: 'unknown secret' })); }
        res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ Authenticated: p.approved }));
      }
      if (req.method === 'POST' && url.pathname === '/Users/AuthenticateWithQuickConnect') {
        const b = await body(), p = pending.get(b.Secret);
        if (p?.approved) { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ User: { Id: USERS.anna.id, Name: USERS.anna.name }, AccessToken: `token-${USERS.anna.id}-${++logins}` })); }
        res.writeHead(401, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ error: 'not approved' }));
      }
      if (req.method === 'POST' && url.pathname === '/Sessions/Logout') { res.writeHead(204); return res.end(); }
      if (req.method === 'POST' && url.pathname === '/approve') {
        const code = url.searchParams.get('code');
        for (const p of pending.values()) if (p.code === code) { p.approved = true; res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ ok: true })); }
        res.writeHead(404, { 'Content-Type': 'application/json' }); return res.end(JSON.stringify({ error: 'unknown code' }));
      }
      res.writeHead(404, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'not found' }));
    })().catch(() => { if (!res.headersSent) { res.writeHead(500); res.end(); } });
  });
  return new Promise(resolvePromise => {
    server.listen(port, '127.0.0.1', () => {
      resolvePromise({
        url: `http://127.0.0.1:${server.address().port}`,
        calls,
        approve(code) { for (const p of pending.values()) if (p.code === code) p.approved = true; },
        setQuick(on) { quick = !!on; },
        setDown(on) { down = !!on; },
        close() { return new Promise(done => { server.closeAllConnections(); server.close(() => done()); }); },
      });
    });
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.argv[2] || 5696);
  const fake = await startFake(port);
  console.log(`Fake Jellyfin on ${fake.url}`);
}
