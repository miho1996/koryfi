// Board: ticker tape, market strip, and three live columns (New, Almost bonded, In pool).
import { esc, api, img, usd, eth, ago, ICON, socials, scoreBadge, every, toast, store, pct, cls, num, go, officialTag, isTokenCopy, OFFICIAL, xTag } from './util.js';
import { canTrade, buy, txLink } from './chain.js';
import { myFee } from './holder.js';

const COLS = [
  ['new', 'New', 'Fresh Pons launches, newest first'],
  ['bonding', 'Almost bonded', 'Closest to graduating into a pool'],
  ['pool', 'In pool', 'Graduated and trading on a DEX'],
];
const SORTS = { new: ['age', 'mcap', 'vol'], bonding: ['progress', 'mcap', 'vol'], pool: ['recent', 'mcap', 'vol'] };
const C = 2 * Math.PI * 25;

export function spark(arr) {
  const pts = (arr || []).map((v, i) => [i, v]).filter(([, v]) => v != null);
  if (pts.length < 2) return '<svg class="spark" viewBox="0 0 84 22"></svg>';
  const vs = pts.map(([, v]) => v), lo = Math.min(...vs), hi = Math.max(...vs), span = hi - lo || hi || 1;
  const d = pts.map(([i, v], k) => `${k ? 'L' : 'M'}${(i / 23 * 82 + 1).toFixed(1)},${(20 - ((v - lo) / span) * 18).toFixed(1)}`).join('');
  const up = vs[vs.length - 1] >= vs[0];
  const c = up ? 'var(--up)' : 'var(--down)';
  const [lx, ly] = d.slice(d.lastIndexOf('L') + 1).split(',');
  return `<svg class="spark" viewBox="0 0 84 22" aria-hidden="true"><path d="${d}L83,22L1,22Z" fill="${up ? 'rgba(95,211,141,.08)' : 'rgba(255,92,71,.08)'}" stroke="none"/><path d="${d}" stroke="${c}"/><rect x="${(+lx - 1.5).toFixed(1)}" y="${(+ly - 1.5).toFixed(1)}" width="3" height="3" fill="${c}"/></svg>`;
}

function ring(v) {
  const p = Math.max(0, Math.min(100, v.progress)) / 100;
  // HUD reticle: tick bezel, progress arc, four crosshair notches
  return `<div class="ring ${v.graduated ? 'done' : ''}" title="${v.graduated ? 'Graduated' : 'Bonding ' + v.progress + '%'}"><svg viewBox="0 0 60 60"><circle class="tk" cx="30" cy="30" r="28.5"/><circle class="bg" cx="30" cy="30" r="25"/><circle class="fg" cx="30" cy="30" r="25" transform="rotate(-90 30 30)" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - p)).toFixed(1)}"/><g class="xhg"><path class="xh" d="M30 -2v5M30 57v5M-2 30h5M57 30h5"/></g></svg>${img(v.image, v.symbol)}</div>`;
}

// Dev chip: a fresh dev sell pulses red with how long ago it happened
function devChip(v) {
  const ago = v.dev_sold_ts ? Date.now() / 1000 - v.dev_sold_ts : null;
  if (ago != null && ago < 3600) return `<span class="chipx bad devhot" title="The creator sold ${Math.max(1, Math.round(ago / 60))} min ago">Dev sold ${Math.max(1, Math.round(ago / 60))}m</span>`;
  if (v.dev_sold > 0) return '<span class="chipx bad" title="The creator has sold">Dev sold</span>';
  if (v.creator_dumps >= 2) return `<span class="chipx bad" title="This dev sold out of ${v.creator_dumps} earlier launches">Dumper dev</span>`;
  return `<span class="chipx" title="Creator holds">Dev ${v.dev_pct}%</span>`;
}

function card(v, isNew) {
  const vol = v.stage === 'pool' ? usd(v.vol_24h_usd) : (v.vol_1h ? (v.eth_usd ? usd(v.vol_1h * v.eth_usd) : eth(v.vol_1h, 2)) : '—');
  return `<div class="card${isNew ? ' flash' : ''}" role="link" tabindex="0" data-go="/token/${v.token}" data-id="${v.token}">
    ${ring(v)}
    <div class="l1"><b>${esc(v.symbol)}</b>${officialTag(v)}${xTag(v)}<span class="nm">${esc(v.name)}</span>${socials(v)}</div>
    <div class="rt"><span><small>MC</small><span class="mc">${usd(v.mcap_usd)}</span></span>${spark(v.spark)}</div>
    <div class="l2"><span class="age">${ago(v.age_s)}</span>
      <span class="stat" title="Holders">${ICON.hold}${num(v.holders, 0)}</span>
      <span class="stat" title="Volume ${v.stage === 'pool' ? '24h' : '1h'}">V ${vol}</span>
      <span class="stat" title="Transactions">TX ${num(v.buys + v.sells, 0)}</span>
      ${v.stage === 'pool' && v.chg_24h ? `<span class="${cls(v.chg_24h)}">${pct(v.chg_24h)}</span>` : v.chg_1h ? `<span class="${cls(v.chg_1h)}">${pct(v.chg_1h)}</span>` : ''}</div>
    <div class="l3">
      <span class="chipx ${v.top10_pct > 55 ? 'bad' : ''}" title="Top 10 wallets hold">T10 ${v.top10_pct}%</span>
      ${devChip(v)}
      ${v.snipe_pct > 0 ? `<span class="chipx ${v.snipe_pct > 15 ? 'bad' : ''}" title="Bought in the first blocks">Snipe ${v.snipe_pct}%</span>` : ''}
      ${v.quote_symbol && v.quote_symbol !== 'ETH' ? `<span class="chipx" title="Paired with">${esc(v.quote_symbol)}</span>` : ''}
      <span class="sp"></span>${scoreBadge(v)}
      <button class="quick" type="button" data-quick title="Quick buy">${ICON.bolt.replace('class="ico"', 'class="ico" style="width:11px;height:11px"')}${store.get('quick', 0.05)}</button></div>
  </div>`;
}

export function render(el) {
  const sort = store.get('boardSort', { new: 'age', bonding: 'progress', pool: 'recent' });
  const xOnly = store.get('boardXLinked', { new: false, bonding: false, pool: false }); // show only tokens whose creator linked that X on Pons
  el.innerHTML = `<h1 class="sr">Board</h1>
    <div class="tape-wrap"><div class="tape" id="tape" aria-label="Trending now"><div class="run"><span class="faint">Loading trending…</span></div></div></div>
    <section class="hero" aria-label="About Koryfi">
      <div class="txt"><span class="badge"><i></i>Live on Robinhood Chain</span>
        <h2>The summit of Robinhood Chain.</h2>
        <p>Every Pons launch, trade and holder read straight from the chain. Perps with live order books from Lighter, side by side.</p></div>
      <div class="cta"><a class="btn ghost" href="/docs" data-link>How it works</a><a class="btn brand" href="/perps/BTC" data-link>Open perps</a></div>
    </section>
    <div class="kstrip" id="kstrip">${['Volume 24h', 'Trades 24h', 'Launches 24h', 'Almost bonded', 'ETH'].map((l) => `<div><small>${l}</small><b class="skel" style="display:inline-block;width:80px;height:18px"></b></div>`).join('')}</div>
    <div class="board">${COLS.map(([k, t, d], i) => `
    <section class="panel col" aria-label="${t}">
      <div class="ph"><i class="code">0${i + 1}</i>${k === 'new' ? '<span class="live-dot"></span>' : ''}<b title="${d}">${t}</b><span class="count" id="c-${k}">—</span><span class="sp"></span>
        <button type="button" class="xf ${xOnly[k] ? 'on' : ''}" data-xf="${k}" aria-pressed="${xOnly[k] ? 'true' : 'false'}" title="Only tokens whose creator linked this X on Pons">X linked</button>
        <div class="seg" role="group" aria-label="Sort">${SORTS[k].map((s) => `<button type="button" data-col="${k}" data-sort="${s}" class="${sort[k] === s ? 'on' : ''}">${s}</button>`).join('')}</div>
      </div>
      <div class="list" id="l-${k}">${'<div class="card"><div class="ring skel" style="border-radius:50%"></div><span class="skel" style="height:14px;width:60%"></span><span></span><span class="skel" style="height:10px;width:80%"></span></div>'.repeat(6)}</div>
    </section>`).join('')}</div>`;

  const seen = new Set();
  let first = true, last = null;
  const paint = () => {
    if (!last) return;
    for (const [k] of COLS) {
      let rows = last[k].map((v) => ({ ...v, eth_usd: last.eth_usd }));
      if (xOnly[k]) rows = rows.filter((v) => v.x_check?.status === 'match');
      const s = sort[k];
      if (s === 'mcap') rows.sort((a, b) => (b.mcap_usd || b.mcap_eth || 0) - (a.mcap_usd || a.mcap_eth || 0));
      if (s === 'vol') rows.sort((a, b) => (b.vol_24h_usd || b.vol_24h || 0) - (a.vol_24h_usd || a.vol_24h || 0));
      const list = el.querySelector('#l-' + k);
      const top = list.scrollTop;
      list.innerHTML = rows.length ? rows.map((v) => card(v, !first && !seen.has(k + v.token))).join('') : `<div class="empty">${xOnly[k] ? 'No token here has its X linked by the creator yet' : 'Nothing here yet'}</div>`;
      list.scrollTop = top;
      rows.forEach((v) => seen.add(k + v.token));
      el.querySelector('#c-' + k).textContent = xOnly[k] ? num(rows.length, 0) : num(last.counts?.[k] ?? rows.length, 0);
    }
    first = false;
  };
  const strip = async () => {
    const s = await api('/api/stats');
    const vals = [
      s.eth_usd ? usd(s.vol_24h_eth * s.eth_usd) + `<em>${num(s.vol_24h_eth, 0)} Ξ</em>` : eth(s.vol_24h_eth, 0),
      num(s.trades_24h, 0),
      last ? num(last.counts.new, 0) : '—',
      last ? num(last.counts.bonding, 0) : '—',
      s.eth_usd ? usd(s.eth_usd, false) : '—',
    ];
    el.querySelectorAll('#kstrip b').forEach((b, i) => { b.classList.remove('skel'); b.removeAttribute('style'); if (b.innerHTML !== vals[i]) { b.innerHTML = vals[i]; } });
  };
  const tape = async () => {
    const { rows } = await api('/api/trending?win=1h');
    if (!rows.length) return;
    const item = (r, i) => `<a href="/token/${r.token}" data-link><span class="rank">#${i + 1}</span>${img(r.image, r.symbol, 'sm')}<b>${esc(r.symbol)}</b><span class="mono dim">${usd(r.mcap_usd)}</span><span class="mono ${cls(r.chg_1h)}">${pct(r.chg_1h)}</span></a>`;
    const html = rows.slice(0, 16).map(item).join('');
    el.querySelector('#tape').innerHTML = `<div class="run">${html}</div><div class="run" aria-hidden="true">${html}</div>`;
  };
  el.addEventListener('click', (e) => {
    const xf = e.target.closest('[data-xf]');
    if (xf) { e.preventDefault(); const k = xf.dataset.xf; xOnly[k] = !xOnly[k]; store.set('boardXLinked', xOnly); xf.classList.toggle('on', xOnly[k]); xf.setAttribute('aria-pressed', String(xOnly[k])); api('/api/board' + (Object.keys(xOnly).some((c) => xOnly[c]) ? '?x=' + Object.keys(xOnly).filter((c) => xOnly[c]).join(',') : '')).then((d) => { last = d; paint(); }).catch(() => paint()); return; }
    const b = e.target.closest('[data-sort]');
    if (b) { e.preventDefault(); sort[b.dataset.col] = b.dataset.sort; store.set('boardSort', sort); el.querySelectorAll(`[data-col="${b.dataset.col}"]`).forEach((x) => x.classList.toggle('on', x === b)); paint(); return; }
    const qb = e.target.closest('[data-quick]');
    if (qb) {
      e.preventDefault(); e.stopPropagation();
      const tok = qb.closest('[data-go]')?.dataset.go?.split('/').pop();
      const v = last && [...last.new, ...last.bonding, ...last.pool].find((x) => x.token === tok);
      if (!v) return;
      if (isTokenCopy(v)) { toast(`${v.symbol} at this address is not the official token. Quick buy is off for copies.`); return; }
      if (!canTrade(v)) { toast(v.graduated ? `${v.symbol} trades in a pool now: opening its page` : `${v.symbol} is not paired with ETH: opening its page`); go('/token/' + v.token); return; }
      const amt = String(store.get('quick', 0.05));
      qb.disabled = true;
      myFee().then((fee) => buy(v, amt, fee)).then((r) => toast(`Bought ${num(r.out, 0)} ${esc(v.symbol)} for ${amt} Ξ · <a class="acc" href="${txLink(r.hash)}" target="_blank" rel="noopener">View tx</a>`, { html: true, ms: 7000 }))
        .catch((er) => toast(er.code === 4001 || /reject|denied|cancel/i.test(er.message || '') ? 'Cancelled in wallet' : er.message))
        .finally(() => { qb.disabled = false; });
      return;
    }
    if (e.target.closest('a')) return;
    const c = e.target.closest('[data-go]');
    if (c) go(c.dataset.go);
  });
  el.addEventListener('keydown', (e) => { const c = e.target.closest?.('[data-go]'); if (c && e.key === 'Enter') go(c.dataset.go); });
  const stops = [every(4000, async () => { const wasEmpty = !last; last = await api('/api/board' + (Object.keys(xOnly).some((k) => xOnly[k]) ? '?x=' + Object.keys(xOnly).filter((k) => xOnly[k]).join(',') : '')); paint(); if (wasEmpty) strip().catch(() => {}); }), every(10000, strip), every(30000, tape)];
  return () => stops.forEach((f) => f());
}
