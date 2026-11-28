// Shared helpers: formatting, API, icons, small DOM utilities.

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const EXPLORER = 'https://robinhoodchain.blockscout.com';

export async function api(path, opts) {
  const r = await fetch(path, opts);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}

export function usd(v, compact = true) {
  if (v == null || !isFinite(v)) return '—';
  const a = Math.abs(v);
  if (compact && a >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B';
  if (compact && a >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M';
  if (compact && a >= 1e4) return '$' + (v / 1e3).toFixed(1) + 'K';
  if (a >= 1) return '$' + v.toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (a === 0) return '$0';
  return '$' + small(v);
}
export function small(v) {
  if (v == null || !isFinite(v)) return '—';
  const a = Math.abs(v);
  if (a >= 1) return v.toLocaleString('en-US', { maximumFractionDigits: 4 });
  if (a >= 0.001) return v.toPrecision(4);
  const s = a.toExponential(3); // 1.234e-7 -> 0.0₆1234
  const [m, e] = s.split('e-');
  const zeros = Number(e) - 1;
  const sub = String(zeros).split('').map((d) => '₀₁₂₃₄₅₆₇₈₉'[d]).join('');
  return (v < 0 ? '-' : '') + '0.0' + sub + m.replace('.', '').slice(0, 4);
}
export function num(v, d = 2) {
  if (v == null || !isFinite(v)) return '—';
  const a = Math.abs(v);
  if (a >= 1e9) return (v / 1e9).toFixed(2) + 'B';
  if (a >= 1e6) return (v / 1e6).toFixed(2) + 'M';
  if (a >= 1e4) return (v / 1e3).toFixed(1) + 'K';
  return v.toLocaleString('en-US', { maximumFractionDigits: d });
}
export const eth = (v, d = 3) => (v == null || !isFinite(v) ? '—' : (Math.abs(v) < 0.001 && v !== 0 ? small(v) : v.toFixed(d)) + ' Ξ');
export const pct = (v, d = 1) => (v == null || !isFinite(v) ? '—' : (v > 0 ? '+' : '') + v.toFixed(d) + '%');
export const cls = (v) => (v > 0 ? 'up' : v < 0 ? 'down' : 'dim');
export function ago(sec) {
  if (sec == null) return '—';
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return s + 's';
  if (s < 3600) return Math.floor(s / 60) + 'm';
  if (s < 86400) return Math.floor(s / 3600) + 'h';
  return Math.floor(s / 86400) + 'd';
}
export const since = (ts) => ago(Date.now() / 1000 - ts);
export const short = (a) => (a ? a.slice(0, 6) + '…' + a.slice(-4) : '');

export function img(src, sym, size = '') {
  const letter = esc((sym || '?').replace('$', '').slice(0, 2).toUpperCase());
  if (!src) return `<span class="av ${size}">${letter}</span>`;
  const u = src.startsWith('ipfs://') || src.startsWith('https://') ? '/img/' + encodeURIComponent(src) + '?s=160' : src;
  return `<img class="av ${size}" src="${esc(u)}" alt="" loading="lazy" decoding="async" data-l="${letter}" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:this.className,textContent:this.dataset.l}))">`;
}

export function toast(msg, { html = false, ms = 2600 } = {}) {
  const t = $('#toast');
  if (html) t.innerHTML = msg; else t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => t.classList.remove('on'), ms);
}
export async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('Copied'); } catch { toast(text); }
}

export const store = {
  get(k, d) { try { const v = localStorage.getItem('kestrel:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('kestrel:' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};

// Wallet: the connected address. Signing and the network switch live in chain.js.
export const wallet = {
  get address() { return store.get('wallet', null); },
  async connect() {
    if (!window.ethereum) {
      const a = prompt('No browser wallet found. Paste a wallet address to view it:');
      if (a && /^0x[0-9a-fA-F]{40}$/.test(a.trim())) { store.set('wallet', a.trim().toLowerCase()); dispatchEvent(new Event('wallet')); }
      return;
    }
    try {
      const [a] = await window.ethereum.request({ method: 'eth_requestAccounts' });
      if (a) {
        store.set('wallet', a.toLowerCase()); dispatchEvent(new Event('wallet')); toast('Wallet connected');
        window.ethereum.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: '0x1237' }] }).catch(() => {});
      }
    } catch { toast('Connection cancelled'); }
  },
  disconnect() { store.set('wallet', null); dispatchEvent(new Event('wallet')); },
};

const P = (d) => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const ICON = {
  board: P('<rect x="3" y="3" width="7" height="18" rx="2"/><rect x="14" y="3" width="7" height="11" rx="2"/>'),
  trend: P('<path d="M3 17l6-6 4 4 8-8"/><path d="M14 7h7v7"/>'),
  live: P('<circle cx="12" cy="12" r="2"/><path d="M16.2 7.8a6 6 0 0 1 0 8.4M7.8 16.2a6 6 0 0 1 0-8.4M19 5a10 10 0 0 1 0 14M5 19A10 10 0 0 1 5 5"/>'),
  perps: P('<path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/>'),
  lp: P('<path d="M12 3s7 7.5 7 12a7 7 0 0 1-14 0c0-4.5 7-12 7-12z"/>'),
  track: P('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3M11 8v6M8 11h6"/>'),
  wallet: P('<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M16 13h2M3 10h18M7 6V4h10v2"/>'),
  ai: P('<path d="M12 3l2.2 5.3L20 10l-5.8 1.7L12 17l-2.2-5.3L4 10l5.8-1.7z"/><path d="M19 17l.9 2.1L22 20l-2.1.9L19 23l-.9-2.1L16 20l2.1-.9z"/>'),
  more: P('<path d="M6 9l6 6 6-6"/>'),
  radar: P('<path d="M3 12h4l3-8 4 16 3-8h4"/>'),
  dots: P('<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'),
  search: P('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>'),
  copy: P('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>'),
  x: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.2 2.3h3.3l-7.2 8.3 8.5 11.2h-6.7l-5.2-6.8-6 6.8H1.7l7.7-8.8L1.3 2.3h6.8l4.7 6.2zm-1.2 17.5h1.8L7.1 4.1H5.1z"/></svg>',
  tg: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.9 4.3 18.6 20c-.2 1.1-.9 1.4-1.8.9l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1 9.2-8.3c.4-.4-.1-.6-.6-.2L6 13.5 1.1 12c-1.1-.3-1.1-1.1.2-1.6L20.5 3c.9-.3 1.7.2 1.4 1.3z"/></svg>',
  web: P('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'),
  user: P('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  ext: P('<path d="M14 4h6v6M20 4l-9 9M19 14v6H4V5h6"/>'),
  fire: P('<path d="M12 22c4 0 7-3 7-7 0-3-2-5.5-3.5-7 0 2-1 3.5-2.5 4 0-3-1.5-6.5-4.5-8.5.5 3-2.5 5.5-3.5 8C4.5 13.5 5 16 5 16c0 3.5 3 6 7 6z"/>'),
  bell: P('<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>'),
  shield: P('<path d="M12 3l8 3v6c0 5-3.5 8.5-8 9-4.5-.5-8-4-8-9V6z"/>'),
  hold: P('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>'),
  doc: P('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>'),
  map: P('<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>'),
  code: P('<path d="m8 8-5 4 5 4M16 8l5 4-5 4M14 4l-4 16"/>'),
  gear: P('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  bolt: P('<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'),
};

export function socials(v) {
  const s = [];
  if (v.x) s.push(`<a href="${esc(v.x)}" target="_blank" rel="noopener" title="X" onclick="event.stopPropagation()">${ICON.x}</a>`);
  if (v.tg) s.push(`<a href="${esc(v.tg)}" target="_blank" rel="noopener" title="Telegram" onclick="event.stopPropagation()">${ICON.tg}</a>`);
  if (v.site) s.push(`<a href="${esc(v.site)}" target="_blank" rel="noopener" title="Website" onclick="event.stopPropagation()">${ICON.web}</a>`);
  return s.length ? `<span class="socials">${s.join('')}</span>` : '';
}
export const scoreBadge = (v) => `<span class="score ${v.band}" title="Koryfi score: ${v.score}/100">${v.score}</span>`;
export const go = (path) => { history.pushState({}, '', path); dispatchEvent(new Event('route')); };

// Poll helper that pauses when the tab is hidden; returns a stop function
export function every(ms, fn) {
  let t = null, stopped = false;
  const tick = async () => {
    if (stopped) return;
    if (!document.hidden) { try { await fn(); } catch { /* next tick */ } }
    t = setTimeout(tick, ms);
  };
  tick();
  return () => { stopped = true; clearTimeout(t); };
}

export function chartTheme() {
  return {
    layout: { background: { type: 'solid', color: 'transparent' }, textColor: '#a9a491', fontFamily: "'Inter', system-ui, sans-serif", fontSize: 11 },
    grid: { vertLines: { color: 'rgba(255,255,255,0.04)' }, horzLines: { color: 'rgba(255,255,255,0.04)' } },
    rightPriceScale: { borderColor: '#25231c' },
    timeScale: { borderColor: '#25231c', timeVisible: true, secondsVisible: false },
    crosshair: { mode: 0, vertLine: { color: 'rgba(255,255,255,0.3)', labelBackgroundColor: '#25231c' }, horzLine: { color: 'rgba(255,255,255,0.3)', labelBackgroundColor: '#25231c' } },
  };
}
export const CANDLE = { upColor: '#5fd38d', downColor: '#ff5c47', borderUpColor: '#5fd38d', borderDownColor: '#ff5c47', wickUpColor: '#5fd38d', wickDownColor: '#ff5c47' };
export async function charts() {
  for (let i = 0; i < 50 && !window.LightweightCharts; i += 1) await new Promise((r) => setTimeout(r, 100));
  return window.LightweightCharts;
}

// The server adds these fields only when a project token is configured.
export const BUY_TOKEN = document.querySelector('meta[name="project-token-address"]')?.content || null;
// project-token-symbol turns on holder access; official-symbol only marks the official token and its copies.
const HOLDER_SYMBOL = document.querySelector('meta[name="project-token-symbol"]')?.content || '';
export const OFFICIAL_SYMBOL = HOLDER_SYMBOL || document.querySelector('meta[name="official-symbol"]')?.content || '';
export const OFFICIAL = OFFICIAL_SYMBOL ? BUY_TOKEN : null;
export const HOLDERS = HOLDER_SYMBOL ? BUY_TOKEN : null;
// Koryfi holder tag: wallets holding the holder line of the project token (refreshed every 5 minutes)
let holderSet = new Set();
export async function loadHolderSet() {
  if (!HOLDERS) return;
  try { const j = await fetch('/api/holder/list').then((r) => r.json()); holderSet = new Set(j.wallets || []); } catch { /* keep the last list */ }
}
export const hTag = (w) => (w && holderSet.has(String(w).toLowerCase()) ? '<span class="htag" title="Holds the Koryfi holder line">K</span>' : '');
export const BUY_URL = BUY_TOKEN ? `https://ponsfamily.com/launchpad/${BUY_TOKEN}` : null;
export const isTokenCopy = (v) => !!OFFICIAL && !!v && v.token !== OFFICIAL
  && [v.symbol, v.name].some((label) => label?.toLowerCase() === OFFICIAL_SYMBOL.toLowerCase());
export const officialTag = (v) => {
  if (!OFFICIAL || !v) return '';
  if (v.token === OFFICIAL) return '<span class="offtag ok" title="Official project token">Official</span>';
  return isTokenCopy(v) ? '<span class="offtag bad" title="Uses the project token name or symbol">UNOFFICIAL</span>' : '';
};

// X check: the token's X versus the X its creator linked on their Pons profile (signed in with X, so it can't be faked)
export function xTag(v) {
  const c = v && v.x_check;
  if (!c) return '';
  if (c.status === 'copied') return `<span class="offtag bad" title="Token links @${esc(c.token_handle)}, an X account linked on Pons by another wallet">FAKE X</span>`;
  if (c.status === 'mismatch') return `<span class="offtag bad" title="Token links @${esc(c.token_handle)}, but its creator's Pons profile is linked to @${esc(c.linked_handle)}">FAKE X</span>`;
  if (c.status === 'match') return `<span class="offtag ok" title="The creator linked @${esc(c.token_handle)} on their Pons profile">X LINKED</span>`;
  if (c.status === 'unlinked') return `<span class="offtag mid" title="The token links @${esc(c.token_handle)}, but its creator has no X linked on Pons">X NOT LINKED</span>`;
  return '';
}
