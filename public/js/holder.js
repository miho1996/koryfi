// Holder access in the browser: sign in with the wallet, keep the session, read perks and fees.
import { $, esc, api, num, usd, store, toast, short, ICON, OFFICIAL, OFFICIAL_SYMBOL, HOLDERS } from './util.js';
import { account } from './chain.js';

let me = null, meAt = 0, feesCfg = null, feesAt = 0;
const ticker = () => '$' + esc(OFFICIAL_SYMBOL);
export const holderToken = () => HOLDERS ? store.get('holderSession', null) : null;

export async function holderStatus(force = false) {
  const t = holderToken();
  if (!t) { me = null; return null; }
  if (!force && me && Date.now() - meAt < 60000) return me;
  try {
    const r = await fetch('/api/holder/me', { headers: { 'x-holder': t } });
    if (r.status === 401) { store.set('holderSession', null); me = null; return null; }
    me = await r.json(); meAt = Date.now();
  } catch { /* keep the last known status */ }
  return me;
}
export const isHolder = () => !!(me && me.holder);

export async function fees(force = false) {
  if (!force && feesCfg && Date.now() - feesAt < 120000) return feesCfg;
  try { feesCfg = await api('/api/fees'); feesAt = Date.now(); } catch { feesCfg = feesCfg || { active: false, bps: 0, min_tokens: 1e6 }; }
  return feesCfg;
}
// The fee this wallet pays right now: 0 for holders, FEE_BPS for everyone else (only once a fee wallet is set).
export async function myFee() {
  if (!HOLDERS) return { bps: 0, wallet: null, reason: 'off' };
  const f = await fees();
  if (!f.active) return { bps: 0, wallet: null, reason: 'off' };
  const h = await holderStatus();
  if (h && h.holder) return { bps: 0, wallet: null, reason: 'holder' };
  return { bps: f.bps, wallet: f.wallet, reason: 'standard' };
}

// Sign a plain message with the wallet (no transaction, no gas) to prove ownership.
export async function unlock() {
  const addr = await account();
  const { message } = await api(`/api/holder/nonce?addr=${addr}`);
  const sig = await window.ethereum.request({ method: 'personal_sign', params: [message, addr] });
  const r = await fetch('/api/holder/verify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ addr, sig }) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || 'Sign-in failed');
  store.set('holderSession', j.session);
  me = j; meAt = Date.now();
  dispatchEvent(new Event('holder'));
  return j;
}
export function signOut() { store.set('holderSession', null); me = null; dispatchEvent(new Event('holder')); }

const errText = (e) => (e && (e.code === 4001 || /reject|denied|cancel/i.test(e.message || '')) ? 'Cancelled in wallet' : (e && e.message) || 'Something went wrong');

// Sidebar badge
const line = (h, f) => { const n = (h && h.min_tokens) || (f && f.min_tokens) || 1e6; return n % 1e6 === 0 ? n / 1e6 + 'M' : num(n, 0); };
export function badge(h) {
  if (h && h.holder) return `<a class="hb on" href="/holders" data-link title="${ticker()} holder"><i></i><span>Holder</span><small>Pro AI · holder tag</small></a>`;
  return `<a class="hb" href="/holders" data-link><i></i><span>Unlock with ${ticker()}</span><small>Hold ${line(h)}+ for Pro</small></a>`;
}

// /holders page
export async function render(el) {
  if (!HOLDERS) {
    el.innerHTML = '<div class="doc"><h1>Holder access</h1><p>Holder access is currently unavailable.</p></div>';
    return null;
  }
  const draw = async () => {
    const [h, f] = await Promise.all([holderStatus(true), fees(true)]);
    const min = line(h, f);
    const b = f.burned || {};
    el.innerHTML = `<div class="doc holders">
      <span class="tag">${ticker()}</span>
      <h1>Hold ${min} ${ticker()}. Unlock the pro side.</h1>
      <p>Hold ${min} or more ${ticker()} in your wallet and the terminal opens up. No subscription: your bag is the key. You prove the wallet is yours with a signature, which is free and is not a transaction.</p>
      <div class="perks">
        <div><b>Pro Ask AI <span class="pill up" style="background:var(--panel2)">Live</span></b><span>The stronger model (${esc(f.ai?.holder_model || 'pro')}) and no daily cap. Free users get ${f.ai?.daily_free ?? 40} questions a day.</span></div>
        <div><b>Koryfi holder tag <span class="pill up" style="background:var(--panel2)">Live</span></b><span>Your wallet is marked <span class="htag">K</span> across the terminal: live trades, token pages and the tracker.</span></div>
        <div><b>Instant alerts <span class="pill acc" style="background:var(--panel2)">Next</span></b><span>Dev sells, graduations, whale buys and tracked wallets. Holders get them the moment they land, everyone else later.</span></div>
        <div><b>Early access <span class="pill acc" style="background:var(--panel2)">Next</span></b><span>Copy-trading and every new tool open to holders first.</span></div>
      </div>
      <p class="note">The line is counted in tokens, not dollars, so a falling price never takes your perks away. Your bag is read from the chain every few minutes: drop below ${min} and the perks pause until you are back above it.</p>
      <div class="panel hold-card">${h ? `
        <div class="hrow"><span class="dim">Wallet</span><b class="mono">${short(h.address)}</b></div>
        <div class="hrow"><span class="dim">Your ${ticker()}</span><b class="mono">${num(h.tokens, 0)}</b></div>
        <div class="hrow"><span class="dim">Value now</span><b class="mono">${h.usd ? usd(h.usd) : '—'}</b></div>
        <div class="hstat ${h.holder ? 'up' : 'warn'}">${h.holder ? 'Holder perks are on' : `Add ${num(h.need_tokens, 0)} more ${ticker()} to unlock`}</div>
        <div class="hact">${h.holder ? '' : `<a class="btn brand" href="/token/${OFFICIAL}" data-link>Buy ${ticker()}</a>`}<button class="btn" type="button" data-recheck>Check again</button><button class="btn ghost" type="button" data-out>Sign out</button></div>`
      : `<p class="dim" style="margin:0 0 14px">Connect the wallet that holds ${ticker()} and sign once.</p><div class="hact"><button class="btn pri big-btn" type="button" data-unlock>Sign in with wallet</button><a class="btn" href="/token/${OFFICIAL}" data-link>Buy ${ticker()}</a></div>`}
      </div>
      <h2>Burned</h2>
      <div class="kstrip kstrip3" style="margin:12px 0 0">
        <div><small>Burned so far</small><b>${b.tokens != null ? num(b.tokens, 0) : '—'}</b></div>
        <div><small>Share of supply</small><b>${b.pct != null ? b.pct.toFixed(2) + '%' : '—'}</b></div>
        <div><small>Holder line</small><b>${min}</b></div>
      </div>
      <p class="note" style="margin-top:12px">Burns sit in <span class="mono">0x…dEaD</span>, a wallet nobody has keys to. Contract <span class="mono">${OFFICIAL}</span>.</p>
    </div>`;
  };
  await draw();
  el.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-unlock')) {
      b.disabled = true; b.textContent = 'Check your wallet…';
      try { const r = await unlock(); toast(r.holder ? 'Holder perks unlocked' : `Signed in. Add more ${ticker()} to unlock`); await draw(); } catch (er) { toast(errText(er)); b.disabled = false; b.textContent = 'Sign in with wallet'; }
    }
    if (b.hasAttribute('data-recheck')) { await holderStatus(true); await draw(); }
    if (b.hasAttribute('data-out')) { signOut(); await draw(); }
  });
  return null;
}
export { errText };
