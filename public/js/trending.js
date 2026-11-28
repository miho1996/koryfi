// Trending: Pons tokens ranked by volume in a window, plus trending DEX pools.
import { esc, api, img, usd, eth, small, pct, cls, num, ago, scoreBadge, every, go, store } from './util.js';

export function render(el) {
  let win = store.get('trendWin', '1h');
  el.innerHTML = `<div class="page"><h1>Trending</h1><p class="lead">What Robinhood Chain is buying right now. Pons tokens ranked by bonding-curve volume, and the hottest DEX pools.</p>
    <section class="panel"><div class="ph"><div class="tabs" id="w">${['5m', '1h', '6h', '24h', 'pools'].map((w) => `<button type="button" data-w="${w}">${w === 'pools' ? 'DEX pools' : w}</button>`).join('')}</div><span class="sp"></span><span class="faint" id="upd"></span></div>
    <div class="tw" id="tb"><div class="empty">Loading…</div></div></section></div>`;
  const tabs = () => el.querySelectorAll('[data-w]').forEach((b) => b.classList.toggle('on', b.dataset.w === win));
  const load = async () => {
    const tb = el.querySelector('#tb');
    if (win === 'pools') {
      const { rows } = await api('/api/trending-pools');
      tb.innerHTML = rows.length ? `<table class="t"><thead><tr><th>#</th><th>Pool</th><th class="r">Price</th><th class="r">1h</th><th class="r">24h</th><th class="r">Volume 24h</th><th class="r">Liquidity</th><th class="r">FDV</th></tr></thead><tbody>${rows.map((r, i) => `<tr class="row" data-go="/token/${r.token}"><td class="faint mono">${i + 1}</td><td><div class="tok">${img(r.image, r.symbol, 'sm')}<b>${esc(r.symbol || '')}</b><span>${esc(r.name)}</span></div></td><td class="r mono">${usd(r.price_usd)}</td><td class="r mono ${cls(r.chg_1h)}">${pct(r.chg_1h)}</td><td class="r mono ${cls(r.chg_24h)}">${pct(r.chg_24h)}</td><td class="r mono">${usd(r.vol_24h_usd)}</td><td class="r mono">${usd(r.liq_usd)}</td><td class="r mono">${usd(r.mcap_usd)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">Pool data is busy, try again in a moment.</div>';
    } else {
      const { rows } = await api('/api/trending?win=' + win);
      tb.innerHTML = rows.length ? `<table class="t"><thead><tr><th>#</th><th>Token</th><th class="r">Price</th><th class="r">Market cap</th><th class="r">Volume ${win}</th><th class="r">Trades</th><th class="r">Change</th><th class="r">Buyers</th><th class="r">Bonding</th><th class="r">Age</th><th class="r">Score</th></tr></thead><tbody>${rows.map((r, i) => {
        const ch = win === '5m' ? r.chg_5m : win === '1h' ? r.chg_1h : r.chg_24h;
        return `<tr class="row" data-go="/token/${r.token}"><td class="faint mono">${i + 1}</td><td><div class="tok">${img(r.image, r.symbol, 'sm')}<b>${esc(r.symbol)}</b><span>${esc(r.name)}</span></div></td><td class="r mono">${r.price_usd != null ? usd(r.price_usd) : small(r.price_eth)}</td><td class="r mono">${usd(r.mcap_usd)}</td><td class="r mono">${r.win_vol_usd != null ? usd(r.win_vol_usd) : eth(r.win_vol_eth, 2)}</td><td class="r mono">${num(r.win_trades, 0)}</td><td class="r mono ${cls(ch)}">${pct(ch)}</td><td class="r mono">${num(r.buyers, 0)}</td><td class="r mono">${r.graduated ? '<span class="up">pool</span>' : r.progress + '%'}</td><td class="r mono dim">${ago(r.age_s)}</td><td class="r">${scoreBadge(r)}</td></tr>`;
      }).join('')}</tbody></table>` : '<div class="empty">No curve trades in this window.</div>';
    }
    el.querySelector('#upd').textContent = 'Updated ' + new Date().toLocaleTimeString();
  };
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-w]');
    if (b) { win = b.dataset.w; store.set('trendWin', win); tabs(); load(); return; }
    const r = e.target.closest('tr[data-go]');
    if (r) go(r.dataset.go);
  });
  tabs();
  return every(10000, load);
}
