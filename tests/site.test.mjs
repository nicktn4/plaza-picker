/* Site checks for the whole app. Run from app: node --test tests/site.test.mjs */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SHEETS } from '../idle/sheets.js';

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PAGES = ['index.html', 'picker.html', 'idle.html'];
const CSS = ['idle/style.css'];

const read = p => readFileSync(p, 'utf8');
const rel = p => relative(APP, p).split(sep).join('/');
const skip = addr => !addr || addr.startsWith('data:') || addr.startsWith('#') || addr.startsWith('http:') || addr.startsWith('https:') || addr.startsWith('//') || addr.startsWith('mailto:');
const resolveFrom = (from, addr) => resolve(dirname(from), decodeURIComponent(addr.split(/[?#]/)[0]));

function attrs(text) {
  const out = [];
  for (const m of text.matchAll(/\b(?:src|href)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) out.push(m[1] ?? m[2]);
  return out;
}
function urls(text) {
  const out = [];
  for (const m of text.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\)/g)) out.push(m[1] ?? m[2] ?? m[3].trim());
  return out;
}
function imports(text) {
  const out = [];
  for (const m of text.matchAll(/import\s+(?:[^'"]*?\sfrom\s*)?['"]([^'"]+)['"]/g)) out.push(m[1]);
  return out;
}
function sheetTables(text) {
  // Evaluate the SHEETS literal found between the fighters markers (picker.html).
  const start = text.indexOf('fighters:start'), end = text.indexOf('fighters:end');
  assert.ok(start !== -1 && end > start, 'fighters markers not found in picker.html');
  const block = text.slice(start, end);
  const m = block.match(/const\s+SHEETS\s*=\s*(\{[\s\S]*?\});/);
  assert.ok(m, 'SHEETS table not found between fighters markers');
  return new Function(`return (${m[1]});`)();
}

/* Every file a page asks for, as a set of paths relative to the app root. */
function collect(root) {
  const found = new Set();
  const add = p => { const r = relative(root, p).split(sep).join('/'); if (!r.startsWith('..')) found.add(r); };
  for (const page of PAGES) {
    const file = join(root, page), text = read(file);
    for (const a of attrs(text)) if (!skip(a)) add(resolveFrom(file, a));
    for (const u of urls(text)) if (!skip(u)) add(resolveFrom(file, u));
  }
  for (const css of CSS) {
    const file = join(root, css);
    for (const u of urls(read(file))) if (!skip(u)) add(resolveFrom(file, u));
  }
  const jsFiles = ['title.js', ...readdirSync(join(root, 'idle')).filter(f => f.endsWith('.js')).map(f => `idle/${f}`)];
  for (const js of jsFiles) {
    const file = join(root, js);
    for (const i of imports(read(file))) if (!skip(i)) add(resolveFrom(file, i));
  }
  // Sprite sheets: SHEETS in idle/sheets.js, the fighters table in picker.html,
  // and the six plaza sheets named in picker.html.
  for (const table of [SHEETS, sheetTables(read(join(root, 'picker.html')))]) {
    for (const [id, actions] of Object.entries(table)) for (const key of Object.keys(actions)) add(join(root, 'sprites', id, `${key}.webp`));
  }
  const picker = read(join(root, 'picker.html'));
  const plaza = picker.match(/for\(const n of \[([^\]]+)\]\) loadImage\(`plaza\/\$\{n\}\.webp`/);
  assert.ok(plaza, 'plaza sheet list not found in picker.html');
  for (const name of plaza[1].matchAll(/'([^']+)'/g)) add(join(root, 'plaza', `${name[1]}.webp`));
  return found;
}

function copiedFiles(root) {
  const dockerignore = read(join(root, '.dockerignore')).split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'));
  const ignored = p => dockerignore.some(rule => p === rule.replace(/\/$/, '') || p.startsWith(rule.replace(/\/$/, '') + '/'));
  const walk = (dir, prefix) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const r = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (ignored(r)) continue;
      if (entry.isDirectory()) walk(join(dir, entry.name), r);
      else if (entry.isFile()) found.add(r);
    }
  };
  const found = new Set();
  for (const line of read(join(root, 'Dockerfile')).split(/\r?\n/)) {
    const m = line.match(/^COPY\s+(.+?)\s+(\S+)$/);
    if (!m) continue;
    const dest = m[2].replace(/^\.\//, '').replace(/\/$/, '');
    for (const src of m[1].trim().split(/\s+/)) {
      const p = join(root, src);
      if (!existsSync(p)) continue;
      const isDir = src.endsWith('/') || !/\.[a-z0-9]+$/i.test(src);
      if (isDir) walk(p, dest || src.replace(/\/$/, ''));
      else if (!ignored(src)) found.add(dest ? `${dest}/${src}` : src);
    }
  }
  return { files: found, dockerignore };
}

test('every file a page asks for exists', () => {
  const missing = [...collect(APP)].filter(p => !existsSync(join(APP, p)));
  assert.deepEqual(missing, []);
});

test('everything needed is in the Docker image', () => {
  const { files, dockerignore } = copiedFiles(APP);
  const missing = [...collect(APP)].filter(p => !files.has(p));
  assert.deepEqual(missing, []);
  assert.ok(files.has('server.mjs'), 'server.mjs is not in the Docker image');
  assert.ok(files.has('account.js'), 'account.js is not in the Docker image');
  assert.ok(files.has('idle/cloud.js'), 'idle/cloud.js is not in the Docker image');
  assert.ok(dockerignore.includes('idle/tests'), '.dockerignore does not exclude idle/tests');
  assert.ok(![...files].some(p => p.startsWith('idle/tests/')), 'idle/tests is in the Docker image');
});

test('the menu works', () => {
  const has = (file, href) => new RegExp(`\\bhref\\s*=\\s*["']${href.replace(/\./g, '\\.')}["']`).test(read(join(APP, file)));
  assert.ok(has('index.html', 'idle.html'), 'title screen does not link to idle.html');
  assert.ok(has('index.html', 'picker.html'), 'title screen does not link to picker.html');
  assert.ok(has('idle.html', 'index.html'), 'idle.html does not link back to index.html');
  assert.ok(has('picker.html', 'index.html'), 'picker.html does not link back to index.html');
});

test('test tools are off unless asked for', () => {
  const idle = read(join(APP, 'idle.html'));
  const tag = idle.match(/<[^>]*id="tools"[^>]*>/);
  assert.ok(tag, 'no element with id="tools" in idle.html');
  assert.match(tag[0], /\bhidden\b/, 'the tools element is not hidden');
});

test('no private information', () => {
  const files = [...PAGES, 'title.js', ...readdirSync(join(APP, 'idle')).filter(f => /\.(js|css)$/.test(f)).map(f => `idle/${f}`), 'README.md'];
  const bad = /(?:mediarr\.|\b(?:192\.168|10|100)\.(?:\d+\.){2}\d+|\b[A-Za-z]:[\\/]Users[\\/]|nickhs\.)/i;
  for (const f of files) {
    const m = read(join(APP, f)).match(bad);
    assert.equal(m, null, `${f} contains private information: ${m?.[0]}`);
  }
});

test('no nickhs. in docker-compose.yml or the workflow', () => {
  const workflows = readdirSync(join(APP, '.github', 'workflows')).filter(f => /\.(yml|yaml)$/.test(f));
  assert.ok(workflows.length, 'no workflow file found');
  for (const f of ['docker-compose.yml', ...workflows.map(w => `.github/workflows/${w}`)]) {
    assert.equal(/nickhs\./i.test(read(join(APP, f))), false, `${f} contains nickhs.`);
  }
});
