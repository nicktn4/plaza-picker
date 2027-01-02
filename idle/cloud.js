/* Where the progress lives: in this browser for guests, on the game server for those who log in.
   Accounts also keep a copy in the browser, so that nothing is lost when the server is away for a moment. */
import { call, me, guestSave, GUEST_SAVE } from '../account.js';

const EVERY = 20_000; let user = null, lease = '', rev = 0, n = 0, last = 0, busy = false, over = false, tell = () => {}, stopped = () => {};
const key = () => user ? `${GUEST_SAVE}:${user.id}` : GUEST_SAVE;
const parse = text => { try { return JSON.parse(text); } catch (e) { return null; } };
export const lockName = () => key();
export const player = () => user;
export const listen = (onState, onStop) => { tell = onState; stopped = onStop; };

function ask(title, text, ...choices) { // before the game itself has started
  return new Promise(done => { const d = document.querySelector('#dialog'), make = (tag, t) => Object.assign(document.createElement(tag), { textContent: t }), row = make('div', ''); row.className = 'row'; d.className = ''; d.oncancel = e => e.preventDefault();
    for (const [label, value, go] of choices) { const b = make('button', label); if (go) b.className = 'go'; b.onclick = () => { d.oncancel = null; d.close(); done(value); }; row.append(b); } d.replaceChildren(make('h2', title), make('p', text), row); d.showModal(); });
}
export async function open() { // gives the save to start from, or null
  for (;;) try {
    user = (await me()).user; if (!user) return parse(localStorage.getItem(GUEST_SAVE));
    const k = await call('play', { method: 'POST' }); ({ user, lease, rev } = k); n = 0; const copy = parse(localStorage.getItem(key()));
    if (copy?.save && copy.rev === rev && !(k.save?.seen >= copy.save.seen)) return copy.save; // the last seconds before the page was closed never reached the server
    if (k.save) return k.save;
    const mine = guestSave(); if (mine && await ask('Bring your progress along?', `This browser has a guest party: level ${mine.level}, best stage ${mine.best}. Do you want to move it to your account, ${user.name}?`, ['Move it to my account', true, true], ['Start a new party', false])) { localStorage.setItem(GUEST_SAVE + ':moved', localStorage.getItem(GUEST_SAVE)); localStorage.removeItem(GUEST_SAVE); return mine; }
    return null;
  } catch (e) { if (!await ask('Your account can\'t be reached', `${e.message} Your progress is safe.`, ['Try again', true, true], ['Back to the menu', false])) { location.href = 'index.html'; await new Promise(() => {}); } }
}
export function keep(s) { // often: the browser at once, the server now and then
  if (over) return; if (!user) return localStorage.setItem(key(), JSON.stringify(s));
  try { localStorage.setItem(key(), JSON.stringify({ rev, save: s })); } catch (e) { /* the server has it too */ } if (Date.now() - last > EVERY && !busy) push(s);
}
export async function push(s, leaving = false) {
  if (!user || over) return; last = Date.now(); busy = true;
  try { const r = await call('save', { method: 'PUT', body: { lease, n: ++n, save: s }, keepalive: leaving }); rev = Math.max(rev, r.rev); tell('saved'); }
  catch (e) { if (e.status === 409) { over = true; stopped(); } else tell(e.status === 401 ? 'out' : 'waiting'); } finally { busy = false; }
}
export async function reset() { const k = key(); if (user) await call('reset', { method: 'POST', body: { lease } }); over = true; localStorage.removeItem(k); }
