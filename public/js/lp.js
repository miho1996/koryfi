// LP: Robinhood Chain pools with TVL, volume, fee tier and an estimated fee APR.
import { esc, api, img, usd, pct, cls, num, go, every, ICON } from './util.js';

export function render(el) {
  let sort = 'tvl', rows = [];
  el.innerHTML = `<div class="page"><h1>Liquidity pools</h1><p class="lead">Earn trading fees by providing liquidity. Fee APR is estimated from the last 24 hours of volume and changes every day. Add opens the pool on its DEX.</p>
    <div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));margin-bottom:10px" id="sum"></div>
    <section class="panel"><div class="ph"><span>Pools</span><span class="count" id="n"></span><span class="sp"></span>
      <div class="seg">${[['tvl', 'TVL'], ['vol', 'Volume'], ['apr', 'Fee APR'], ['chg', '24h']].map(([k, l]) => `<button type="button" data-s="${k}">${l}</button>`).join('')}</div></div>
    <div class="tw" id="tb"><div class="empty">Loading pools…</div></div></section></div>`;
  const paint = () => {
    el.querySelectorAll('[data-s]').forEach((b) => b.classList.toggle('on', b.dataset.s === sort));
    const key = { tvl: 'tvl_usd', vol: 'vol_24h_usd', apr: 'apr', chg: 'chg_24h' }[sort];
    const list = rows.slice().sort((a, b) => (b[key] || 0) - (a[key] || 0));
    el.querySelector('#n').textContent = num(list.length, 0);
    const tvl = rows.reduce((s, r) => s + (r.tvl_usd || 0), 0), vol = rows.reduce((s, r) => s + (r.vol_24h_usd || 0), 0);
    el.querySelector('#sum').innerHTML = [['Total value locked', usd(tvl)], ['Volume 24h', usd(vol)], ['Pools tracked', num(rows.length, 0)], ['Best fee APR', list.length ? (Math.max(...rows.map((r) => r.apr || 0))).toFixed(1) + '%' : '—']].map(([a, b]) => `<div class="panel" style="padding:14px 16px"><small class="faint" style="font-weight:700">${a}</small><div class="mono" style="font-size:20px;font-weight:600">${b}</div></div>`).join('');
    el.querySelector('#tb').innerHTML = list.length ? `<table class="t"><thead><tr><th>Pool</th><th>DEX</th><th class="r">Fee</th><th class="r">TVL</th><th class="r">Volume 24h</th><th class="r">Fee APR</th><th class="r">24h</th><th class="r">Txns</th><th></th></tr></thead><tbody>${list.map((r) => `<tr class="row" data-go="/token/${r.base.address}"><td><div class="tok"><span style="display:flex">${img(r.base.image, r.base.symbol, 'sm')}<span style="margin-left:-8px">${img(r.quote.image, r.quote.symbol, 'sm')}</span></span><b>${esc(r.base.symbol || '')}/${esc(r.quote.symbol || '')}</b></div></td><td class="dim">${esc((r.dex || '').replace(/[-_]/g, ' '))}</td><td class="r mono">${(r.fee * 100).toFixed(2)}%</td><td class="r mono">${usd(r.tvl_usd)}</td><td class="r mono">${usd(r.vol_24h_usd)}</td><td class="r mono ${r.apr > 50 ? 'up' : ''}">${r.apr != null ? r.apr.toFixed(1) + '%' : '—'}</td><td class="r mono ${cls(r.chg_24h)}">${pct(r.chg_24h)}</td><td class="r mono">${num(r.txns_24h, 0)}</td><td><a class="btn" href="https://www.geckoterminal.com/robinhood/pools/${r.pool}" target="_blank" rel="noopener" data-add onclick="event.stopPropagation()">Add ${ICON.ext}</a></td></tr>`).join('')}</tbody></table>` : '<div class="empty">Pool data is busy, try again in a moment.</div>';
  };
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b?.dataset.s) { sort = b.dataset.s; paint(); return; }
    if (e.target.closest('[data-add]')) return;
    const r = e.target.closest('tr[data-go]');
    if (r) go(r.dataset.go);
  });
  return every(60000, async () => { rows = (await api('/api/pools')).rows; paint(); });
}
