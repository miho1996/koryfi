// Funding radar: funding, open interest and 24h stats for every Lighter perp, compared with CEX funding.
import { esc, usd, pct, cls, go, store } from './util.js';
import { loadMarkets, subscribe, applyStats, fmtPx, nextFunding, REST } from './lighter.js';

export async function render(el) {
  el.innerHTML = '<div class="page"><h1>Funding radar</h1><p class="lead">Funding, open interest and 24h moves for every perp market on Lighter, next to what the big exchanges pay. Positive funding means longs pay shorts.</p><section class="panel"><div class="ph"><span>Markets</span><span class="count" id="n"></span><span class="sp"></span><label class="field" style="height:32px;width:200px"><input id="q" placeholder="Filter" aria-label="Filter markets"></label></div><div class="tw" id="tb"><div class="empty">Loading…</div></div></section></div>';
  const list = await loadMarkets().catch(() => []);
  let sort = store.get('radarSort', 'fund'), dir = -1;
  let cex = new Map();
  try {
    const j = await fetch(`${REST}/funding-rates`).then((r) => r.json());
    for (const f of j.funding_rates || []) {
      const k = String(f.symbol).toUpperCase();
      if (!cex.has(k)) cex.set(k, {});
      cex.get(k)[f.exchange] = Number(f.rate) * 100; // fraction per period -> %
    }
  } catch { cex = new Map(); }
  const ex = ['binance', 'bybit', 'hyperliquid'].filter((e) => [...cex.values()].some((v) => v[e] != null));
  const paint = () => {
    const q = el.querySelector('#q').value.trim().toUpperCase();
    const key = { fund: (m) => m.fund ?? -1e9, apr: (m) => (m.fund ?? 0) * 24 * 365, oi: (m) => m.oi, vol: (m) => m.vol, chg: (m) => m.chg, sym: (m) => m.sym }[sort];
    const k = dir === -1 ? 1 : -1;
    const rows = list.filter((m) => !q || m.sym.includes(q)).sort((a, b) => (sort === 'sym' ? a.sym.localeCompare(b.sym) * k : (key(b) - key(a)) * k));
    el.querySelector('#n').textContent = rows.length;
    const th = (k, l, r = true) => `<th class="${r ? 'r' : ''}" data-sort="${k}" style="cursor:pointer">${l}${sort === k ? (dir < 0 ? ' ↓' : ' ↑') : ''}</th>`;
    el.querySelector('#tb').innerHTML = `<table class="t"><thead><tr>${th('sym', 'Market', false)}<th class="r">Mark</th>${th('chg', '24h')}${th('vol', 'Volume 24h')}${th('oi', 'Open interest')}${th('fund', 'Funding 1h')}${th('apr', 'Annualised')}<th class="r">Next</th>${ex.map((e) => `<th class="r" title="Last funding on ${esc(e)}, per its own period">${esc(e[0].toUpperCase() + e.slice(1))} 8h</th>`).join('')}</tr></thead><tbody>${rows.map((m) => {
      const c = cex.get(m.sym.toUpperCase()) || {};
      const apr = m.fund != null ? m.fund * 24 * 365 : null;
      return `<tr class="row" data-go="/perps/${esc(m.sym)}"><td><b>${esc(m.sym)}</b> <span class="faint">${m.maxLev}x</span></td><td class="r mono">${fmtPx(m.mark ?? m.last, m)}</td><td class="r mono ${cls(m.chg)}">${pct(m.chg, 2)}</td><td class="r mono">${usd(m.vol)}</td><td class="r mono">${usd(m.oi)}</td><td class="r mono ${cls(m.fund)}">${m.fund != null ? (m.fund > 0 ? '+' : '') + m.fund.toFixed(4) + '%' : '—'}</td><td class="r mono ${cls(apr)}">${apr != null ? apr.toFixed(1) + '%' : '—'}</td><td class="r mono faint">${nextFunding(m.fts)}</td>${ex.map((e) => `<td class="r mono ${cls(c[e])}">${c[e] != null ? c[e].toFixed(4) + '%' : '—'}</td>`).join('')}</tr>`;
    }).join('')}</tbody></table>`;
  };
  el.addEventListener('click', (e) => {
    const h = e.target.closest('[data-sort]');
    if (h) { if (sort === h.dataset.sort) dir = -dir; else { sort = h.dataset.sort; dir = -1; } store.set('radarSort', sort); paint(); return; }
    const r = e.target.closest('tr[data-go]');
    if (r) go(r.dataset.go);
  });
  el.querySelector('#q').addEventListener('input', paint);
  paint();
  let t = 0;
  const off = subscribe('market_stats/all', (d) => { applyStats(d); if (Date.now() - t > 1500) { t = Date.now(); paint(); } });
  return () => off();
}
