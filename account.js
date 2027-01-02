/* Talking to the game's own server about accounts. Without that server (only plain files) everybody is a guest. */
export const GUEST_SAVE = 'idle-party-rpg-road';
export async function call(path, { method = 'GET', body, keepalive = false } = {}) { // throws an error with `status`; 0 means no answer
  let r; try { r = await fetch('api/' + path, { method, keepalive, credentials: 'same-origin', headers: method === 'GET' ? {} : { 'Content-Type': 'application/json', 'X-Game': '1' }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15_000) }); }
  catch (e) { throw Object.assign(new Error('The game server is not answering.'), { status: 0 }); }
  let data = null; try { data = await r.json(); } catch (e) { /* not our server */ } if (!r.ok) throw Object.assign(new Error(data?.error || 'Something went wrong.'), { status: r.status }); if (!data) throw Object.assign(new Error('No accounts here.'), { status: 404 }); return data;
}
export const NOBODY = { login: false, quick: false, user: null, progress: null };
export async function me() { try { return await call('me'); } catch (e) { if (e.status === 404) return NOBODY; throw e; } }
export function guestSave() { try { const s = JSON.parse(localStorage.getItem(GUEST_SAVE)); return s?.best > 0 ? s : null; } catch (e) { return null; } }
