// Koryfi shell: top bar, search, status bar and a tiny router.
import { $, esc, api, img, usd, num, ICON, go, wallet, short, every, scoreBadge, store, officialTag, OFFICIAL, OFFICIAL_SYMBOL, HOLDERS, BUY_TOKEN, BUY_URL, loadHolderSet, toast } from './util.js';
import { badge as holderBadge, holderStatus } from './holder.js';
import { bellHtml, bindBell } from './alerts.js';

const SRC_URL = 'https://github.com/miho1996/koryfi';
const NAV = [
  ['/board', 'Board', ICON.board],
  ['/trending', 'Trending', ICON.trend],
  ['/live', 'Live', ICON.live],
  ['/perps/BTC', 'Perps', ICON.perps, '<span class="tag">Beta</span>'],
  ['/lp', 'LP', ICON.lp],
  ['/dna', 'Dev DNA', ICON.shield],
  ['/tracker', 'Tracker', ICON.track],
  ['/portfolio', 'Portfolio', ICON.wallet],
  ['/ask', 'Ask AI', ICON.ai],
];
const SIDE = [
  ['/radar', 'Funding radar', ICON.radar],
  ['/docs', 'Docs', ICON.doc],
  ['/roadmap', 'Roadmap', ICON.map],
  ['/api', 'API', ICON.code],
  [SRC_URL, 'Source code', ICON.code],
  ['/settings', 'Settings', ICON.gear],
];
const MORE = [
  ['/radar', 'Funding radar', 'Funding, OI and 24h for every perp market'],
  ['/docs', 'Docs', 'How Koryfi reads the chain'],
  ['/roadmap', 'Roadmap', 'What ships next'],
  ['/api', 'API', 'Public endpoints for builders'],
  '-',
  ['/settings', 'Settings', 'Quick-buy, slippage, display'],
  ['/security', 'Security', 'How we keep you safe'],
  [SRC_URL, 'Source code', 'Read the open code on GitHub'],
  ['/terms', 'Terms', 'Use at your own risk'],
];

const buyLabel = OFFICIAL_SYMBOL ? '$' + OFFICIAL_SYMBOL : 'token';
const X_URL = 'https://x.com/koryfi_xyz';
const X_ICO = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-6.4L6.4 22H3.3l7.3-8.3L2.9 2h6.4l4.4 5.9L18.9 2Zm-1.1 18.1h1.7L8.3 3.8H6.5l11.3 16.3Z"/></svg>';

const ROUTES = [
  [/^\/(board)?$/, () => import('./board.js')],
  [/^\/token\/(0x[0-9a-fA-F]{40})$/, () => import('./token.js')],
  [/^\/trending$/, () => import('./trending.js')],
  [/^\/live$/, () => import('./live.js')],
  [/^\/perps(?:\/([A-Za-z0-9._-]+))?$/, () => import('./perps.js')],
  [/^\/radar$/, () => import('./radar.js')],
  [/^\/lp$/, () => import('./lp.js')],
  [/^\/tracker$/, () => import('./tracker.js')],
  [/^\/portfolio$/, () => import('./portfolio.js')],
  [/^\/ask$/, () => import('./ask.js')],
  [/^\/(about|contact|reviews|docs|roadmap|api|settings|security|terms)$/, () => import('./pages.js')],
  [/^\/wallets$/, () => import('./wallets.js')],
  [/^\/dna(?:\/(0x[0-9a-fA-F]{40}))?$/, () => import('./dna.js')],
  [/^\/holders$/, () => import('./holder.js')],
];

const TITLES = { dna: 'Dev DNA', holders: 'Holder access', board: 'Board', token: 'Token', trending: 'Trending', live: 'Live', perps: 'Perps', radar: 'Funding radar', lp: 'Liquidity', tracker: 'Tracker', portfolio: 'Portfolio', ask: 'Ask AI', docs: 'Docs', roadmap: 'Roadmap', api: 'API', settings: 'Settings', security: 'Security', terms: 'Terms' };
const isOn = (href, path) => path === href || path.startsWith(href.split('/').slice(0, 2).join('/') + '/') || path === href.split('/').slice(0, 2).join('/') || (href === '/board' && path === '/');

function header() {
  const path = location.pathname;
  const addr = wallet.address;
  const key = (path.split('/')[1] || 'board');
  const nv = (href, label, ico, ct = '') => `<a class="nv ${isOn(href, path) ? 'on' : ''}" href="${href}" ${href.startsWith('/') ? 'data-link' : 'target="_blank" rel="noopener"'} aria-label="${label}">${ico}<span class="lb">${label}</span>${ct}<span class="tip">${label}</span></a>`;
  $('#rail').innerHTML = `<a class="brand" href="/board" data-link aria-label="Koryfi home"><img src="/brand/koryfi-logo.svg" alt=""><span>Koryfi</span></a>
    ${NAV.map(([href, label, ico, extra]) => nv(href, label, ico, extra ? '<span class="ct tagx">Beta</span>' : '')).join('')}
    <span class="sp"></span>
    <div class="sec">${SIDE.map(([href, label, ico]) => nv(href, label, ico)).join('')}</div>
    <div class="who">${HOLDERS ? `<span id="hbadge">${holderBadge(null)}</span>` : ''}${addr ? `<button class="btn" id="acct" type="button">${ICON.wallet}${short(addr)}</button>` : '<button class="btn pri" id="connect" type="button">Connect wallet</button>'}</div>
    <div class="foot"><a href="/terms" data-link>Terms</a><i>|</i><a href="/security" data-link>Security</a><br>© ${new Date().getFullYear()} Koryfi</div>`;
  $('#dock').innerHTML = [['/board', 'Board', ICON.board], ['/trending', 'Trending', ICON.trend], ['/live', 'Live', ICON.live], ['/perps/BTC', 'Perps', ICON.perps], ['/ask', 'AI', ICON.ai]]
    .map(([href, label, ico]) => `<a href="${href}" data-link class="${isOn(href, path) ? 'on' : ''}">${ico}${label}</a>`).join('');
  $('#top').innerHTML = `
    <div class="crumb"><a class="mlogo" href="/board" data-link aria-label="Koryfi home"><img src="/brand/koryfi-logo.svg" alt="" width="26" height="26"></a><span class="sl">Koryfi /</span><span class="cur">${esc(TITLES[key] || 'Koryfi')}</span></div>
    <span class="sp"></span>
    <span class="readout clk" aria-label="UTC time"><small>UTC</small><span id="clk">--:--:--</span></span>
    <span class="readout blk"><small>Block</small><span id="blk">${lastStats ? Number(lastStats.head).toLocaleString('en-US') : '—'}</span></span>
    <span class="eth" id="ethPx">—</span>
    ${BUY_URL ? `<a class="btn brand buytok" href="/token/${BUY_TOKEN}" data-link aria-label="Buy ${esc(buyLabel)}"><img src="/brand/koryfi-mark-dark.svg" alt="" width="16" height="16"><span>Buy <b>${esc(buyLabel)}</b></span></a>` : `<span class="btn brand buytok soon" role="note" aria-label="Koryfi token: coming soon" title="The Koryfi token is coming soon"><img src="/brand/koryfi-mark-dark.svg" alt="" width="16" height="16"><span>Buy token</span><i class="soonpill">SOON</i></span>`}
    ${bellHtml()}
    <a class="btn ghost xlink" href="${X_URL}" target="_blank" rel="noopener" aria-label="Koryfi on X">${X_ICO}</a>
    <label class="search" id="search">${ICON.search}<input id="q" placeholder="Search ticker or contract" autocomplete="off" spellcheck="false" aria-label="Search tokens"><kbd>/</kbd><div class="results" id="results" hidden></div></label>
    <button class="btn ghost m-only" id="moreBtn" type="button" aria-haspopup="menu" aria-expanded="false" aria-label="More">${ICON.dots}</button>
    ${addr ? `<button class="btn m-only" id="acctTop" type="button">${ICON.wallet}${short(addr)}</button>` : '<button class="btn pri m-only" id="connectTop" type="button">Connect</button>'}`;
  $('#connectTop')?.addEventListener('click', () => wallet.connect());
  $('#acctTop')?.addEventListener('click', (e) => menu(e.currentTarget, [['/portfolio', 'Portfolio', 'Balances and trades'], ['#copy', 'Copy address', short(addr)], ['#off', 'Disconnect', 'Forget this wallet']]));
  $('#connect')?.addEventListener('click', () => wallet.connect());
  $('#acct')?.addEventListener('click', (e) => menu(e.currentTarget, [['/portfolio', 'Portfolio', 'Balances and trades'], ['#copy', 'Copy address', short(addr)], ['#off', 'Disconnect', 'Forget this wallet']]));
  $('#moreBtn').addEventListener('click', (e) => menu(e.currentTarget, MORE));
  bindBell();
  if (lastStats?.eth_usd) $('#ethPx').textContent = usd(lastStats.eth_usd, false).replace('$', '');
  bindSearch();
}

function menu(anchor, items) {
  document.querySelector('.menu')?.remove();
  const m = document.createElement('div');
  m.className = 'menu';
  m.setAttribute('role', 'menu');
  m.innerHTML = items.map((i) => (i === '-' ? '<hr>' : `<a href="${i[0]}" ${i[0].startsWith('/') ? 'data-link' : i[0].startsWith('#') ? '' : 'target="_blank" rel="noopener"'} role="menuitem"><b>${esc(i[1])}</b><small>${esc(i[2])}</small></a>`)).join('');
  document.body.appendChild(m);
  const r = anchor.getBoundingClientRect();
  m.style.top = (r.bottom + 6 + m.offsetHeight > innerHeight - 10 ? r.top - m.offsetHeight - 6 : r.bottom + 6) + 'px';
  m.style.left = Math.max(10, Math.min(innerWidth - m.offsetWidth - 10, r.left < innerWidth / 2 ? r.left : r.right - m.offsetWidth)) + 'px';
  anchor.setAttribute('aria-expanded', 'true');
  m.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a) return;
    const h = a.getAttribute('href');
    if (h === '#copy') { e.preventDefault(); navigator.clipboard?.writeText(wallet.address); }
    if (h === '#off') { e.preventDefault(); wallet.disconnect(); }
    m.remove();
  });
  setTimeout(() => addEventListener('pointerdown', function off(e) { if (!m.contains(e.target)) { m.remove(); anchor.setAttribute('aria-expanded', 'false'); removeEventListener('pointerdown', off); } }), 0);
}

function bindSearch() {
  const q = $('#q'), box = $('#results'), wrap = $('#search');
  let t;
  const run = async () => {
    const v = q.value.trim();
    if (!v) { box.hidden = true; return; }
    if (/^0x[0-9a-fA-F]{40}$/.test(v)) { box.hidden = true; q.value = ''; q.blur(); go('/token/' + v.toLowerCase()); return; }
    try {
      const { rows: found } = await api('/api/search?q=' + encodeURIComponent(v));
      const rows = OFFICIAL ? [...found.filter((r) => r.token === OFFICIAL), ...found.filter((r) => r.token !== OFFICIAL)] : found;
      box.innerHTML = rows.length ? rows.map((r) => `<a class="card" href="/token/${r.token}" data-link style="grid-template-columns:38px 1fr auto">${img(r.image, r.symbol)}<span class="l1"><b>${esc(r.symbol)}</b>${officialTag(r)}<span class="nm">${esc(r.name)}</span></span><span class="rt">${usd(r.mcap_usd)} ${scoreBadge(r)}</span></a>`).join('') : '<div class="empty">No Pons token matches. Paste a contract address to open any token.</div>';
      box.hidden = false;
    } catch { box.hidden = true; }
  };
  q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 180); });
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') run(); if (e.key === 'Escape') { q.value = ''; box.hidden = true; q.blur(); } });
  q.addEventListener('blur', () => setTimeout(() => { box.hidden = true; wrap.classList.remove('open'); }, 200));
  wrap.addEventListener('click', () => { wrap.classList.add('open'); q.focus(); });
}

let lastStats = null;
function statusBar() {
  const el = $('#status');
  const paint = (s) => {
    lastStats = s || lastStats;
    el.innerHTML = `<span class="live"><span class="dot"></span>${s?.ready ? 'Live' : 'Syncing'}</span>
      <span>Robinhood Chain</span><span class="mono">Block ${s ? Number(s.head).toLocaleString('en-US') : '—'}</span>
      <span class="mono">ETH ${s?.eth_usd ? usd(s.eth_usd, false) : '—'}</span>
      <span>${s ? Number(s.launches).toLocaleString('en-US') : '—'} launches (3d) · ${s ? Number(s.trades_24h).toLocaleString('en-US') : '—'} trades 24h</span>
      ${HOLDERS ? '<a href="/holders" data-link>0% fees for holders</a>' : ''}<span class="sp"></span>
      <a href="/api" data-link>API</a><a href="/docs" data-link>Docs</a><a href="/roadmap" data-link>Roadmap</a><a href="/wallets" data-link>Top wallets</a><a href="/about" data-link>About</a><a href="/reviews" data-link>Reviews</a><a href="/contact" data-link>Contact</a><a href="/security" data-link>Security</a><a href="/terms" data-link>Terms</a>`;
    const bk = $('#blk');
    if (bk && s?.head) bk.textContent = Number(s.head).toLocaleString('en-US');
    const e = $('#ethPx');
    if (e && s?.eth_usd) e.textContent = usd(s.eth_usd, false).replace('$', '');
  };
  paint(null);
  every(8000, async () => paint(await api('/api/stats')));
}

let cleanup = null;
let routeId = 0;
async function route() {
  const id = ++routeId;
  document.querySelector('.menu')?.remove();
  const path = location.pathname.replace(/\/+$/, '') || '/';
  header();
  if (HOLDERS) paintHolder();
  const view = $('#view');
  if (typeof cleanup === 'function') { try { cleanup(); } catch { /* ignore */ } }
  cleanup = null;
  for (const [re, load] of ROUTES) {
    const m = path.match(re);
    if (!m) continue;
    view.innerHTML = '';
    const mod = await load();
    if (id !== routeId) return; // the user already went elsewhere
    const done = await mod.render(view, m.slice(1), path);
    // A slow page that finished after the user left: stop its timers and sockets at once
    if (id !== routeId) { if (typeof done === 'function') { try { done(); } catch { /* ignore */ } } return; }
    cleanup = done;
    view.focus({ preventScroll: true });
    return;
  }
  view.innerHTML = `<div class="doc"><h1>Lost in the sky</h1><p>This page does not exist. <a class="acc" href="/board" data-link>Back to the board</a>.</p></div>`;
}

document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-link]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
  e.preventDefault();
  if (a.getAttribute('href') !== location.pathname) { history.pushState({}, '', a.getAttribute('href')); route(); scrollTo(0, 0); }
});
addEventListener('popstate', route);
addEventListener('route', route);
addEventListener('wallet', route);
const paintHolder = () => holderStatus().then((h) => { const el = document.getElementById('hbadge'); if (el) el.innerHTML = holderBadge(h); }).catch(() => {});
if (HOLDERS) addEventListener('holder', paintHolder);
if (HOLDERS) { loadHolderSet(); setInterval(loadHolderSet, 300000); }
addEventListener('keydown', (e) => {
  if (e.key === '/' && !/input|textarea/i.test(document.activeElement?.tagName)) { e.preventDefault(); $('#search')?.classList.add('open'); $('#q')?.focus(); }
});
store.get('seen', null) || store.set('seen', Date.now());
setInterval(() => { const c = $('#clk'); if (c) c.textContent = new Date().toISOString().slice(11, 19); }, 1000);
statusBar();
route();

// Dev sell alerts: when a dev sells a token you opened in the last two days (turn on at /dna)
let devSince = Math.floor(Date.now() / 1000);
every(20000, async () => {
  if (!store.get('devAlerts', false)) return;
  const { rows, now } = await api('/api/devsells?limit=30&since=' + devSince).catch(() => ({ rows: [] }));
  if (now) devSince = Math.max(devSince, ...rows.map((x) => x.ts));
  const seen = store.get('seenTokens', {});
  for (const x of rows.filter((r) => seen[r.token]).slice(0, 3)) {
    const msg = `Dev sold $${x.symbol || '???'}: ${x.eth.toFixed(3)} ETH${x.sold_pct != null ? ` (${x.sold_pct}% of their bag)` : ''}`;
    toast(`<a class="acc" href="/token/${x.token}" data-link>${esc(msg)}</a>`, { html: true, ms: 9000 });
    if ('Notification' in window && Notification.permission === 'granted') { try { const n = new Notification('Koryfi · dev sell', { body: msg, icon: '/brand/koryfi-logo.svg', tag: x.tx }); n.onclick = () => { focus(); go('/token/' + x.token); }; } catch { /* ignore */ } }
  }
});
