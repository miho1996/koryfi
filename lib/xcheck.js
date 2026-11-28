'use strict';
// X check: does the X account a token links to belong to its creator?
// Pons lets a wallet link its X account by signing in with X, so the link cannot be faked.
// We compare the handle in the token's socials with the handle linked on the creator's Pons profile:
//   match     — the creator linked that same X account
//   mismatch  — the creator linked a different X account: the token uses someone else's X (FAKE X)
//   copied    — the creator has no X linked, but another wallet on Pons linked that X: a copy of someone's project (FAKE X)
//   unlinked  — the creator has no X linked, so the token's X cannot be confirmed
//   none      — the token links no X profile

const PONS = process.env.PONS_URL || 'https://ponsfamily.com';
const cache = new Map(); // creator -> { at, x: { username, name, userId } | null }
const owners = new Map(); // lowercased X handle -> wallet that linked it on Pons (from every profile we have read)
const wait = new Map();
let active = 0;
const queue = [];
const lc = (s) => String(s || '').toLowerCase();

// The handle in an X link: x.com/<handle>, twitter.com/<handle>, or the author of x.com/<handle>/status/<id>
const RESERVED = new Set(['i', 'intent', 'home', 'search', 'hashtag', 'share', 'explore', 'messages', 'notifications', 'settings']);
function handleOf(url) {
  const m = String(url || '').trim().match(/^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x|twitter)\.com\/(?:#!\/)?@?([A-Za-z0-9_]{1,15})(?=$|[/?#])/i);
  if (!m || RESERVED.has(m[1].toLowerCase())) return null;
  return m[1];
}

async function fetchProfile(creator) {
  const r = await fetch(`${PONS}/api/profile/${creator}`, { headers: { accept: 'application/json', 'user-agent': 'Koryfi/1.0 (+https://koryfi.xyz)' }, signal: AbortSignal.timeout(8000) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('Pons profile HTTP ' + r.status);
  const j = await r.json();
  const x = j && j.x && j.x.username ? { username: String(j.x.username), name: j.x.name || '', userId: j.x.userId || null } : null;
  return x;
}

function run() {
  while (active < 3 && queue.length) {
    const { creator, resolve } = queue.shift();
    active++;
    fetchProfile(creator)
      .then((x) => { cache.set(creator, { at: Date.now(), x, ok: true }); if (x) owners.set(lc(x.username), creator); resolve(cache.get(creator)); })
      .catch(() => { cache.set(creator, { at: Date.now(), x: null, ok: false }); resolve(cache.get(creator)); })
      .finally(() => { active--; wait.delete(creator); setTimeout(run, 120); });
  }
}

function fresh(e) { return e && Date.now() - e.at < (e.ok ? (e.x ? 6 * 3600e3 : 60 * 60e3) : 2 * 60e3); } // unlinked rechecked hourly: kind to Pons with thousands of creators

// Profile of a creator; starts a lookup when it is not cached
function profile(creator) {
  creator = lc(creator);
  if (!/^0x[0-9a-f]{40}$/.test(creator)) return Promise.resolve(null);
  const e = cache.get(creator);
  if (fresh(e)) return Promise.resolve(e);
  if (wait.has(creator)) return wait.get(creator);
  const p = new Promise((resolve) => { queue.push({ creator, resolve }); run(); });
  wait.set(creator, p);
  return p;
}

function verdict(tokenX, entry, creator) {
  const claimed = handleOf(tokenX);
  if (!claimed) return { status: 'none' };
  if (!entry || !entry.ok) return { status: 'unknown', token_handle: claimed };
  const owner = owners.get(lc(claimed));
  if (!entry.x) return owner && owner !== lc(creator) ? { status: 'copied', token_handle: claimed, owner } : { status: 'unlinked', token_handle: claimed };
  const linked = entry.x.username;
  return { status: lc(linked) === lc(claimed) ? 'match' : 'mismatch', token_handle: claimed, linked_handle: linked, linked_name: entry.x.name };
}

// From the cache only (for lists); kicks off a lookup for the next request
function peek(v) {
  if (!v || !handleOf(v.x)) return { status: 'none' };
  const e = cache.get(lc(v.creator));
  if (!fresh(e)) profile(v.creator);
  return e ? verdict(v.x, e, v.creator) : { status: 'unknown', token_handle: handleOf(v.x) };
}

// Waits for the creator's profile (up to ms)
async function check(v, ms = 3500) {
  if (!v || !handleOf(v.x)) return { status: 'none' };
  const e = await Promise.race([profile(v.creator), new Promise((r) => setTimeout(() => r(cache.get(lc(v.creator)) || null), ms))]);
  return verdict(v.x, e, v.creator);
}

// A fake X lowers the score and adds the flag; a confirmed one is shown as a plus
function apply(v, xc) {
  if (!v) return v;
  const out = { ...v, x_check: xc };
  if ((xc.status === 'mismatch' || xc.status === 'copied') && !(v.flags || []).includes('fake_x')) {
    out.flags = [...(v.flags || []), 'fake_x'];
    out.score = Math.max(1, (v.score || 0) - 30);
    out.band = out.score >= 70 ? 'strong' : out.score >= 45 ? 'fair' : 'weak';
  }
  return out;
}

// Learn who owns which X early: Pons' verified profiles, then the creators of the newest launches
async function warm(creators = []) {
  try {
    const r = await fetch(`${PONS}/api/profile/verified`, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
    const j = await r.json();
    for (const w of j.wallets || []) profile(w);
  } catch { /* Pons unreachable: the creators below still teach us */ }
  for (const w of creators) profile(w);
}

module.exports = { handleOf, profile, check, peek, apply, verdict, warm };
