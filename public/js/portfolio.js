// Portfolio: balances and recent Pons trades for the connected (or pasted) wallet.
import { esc, api, img, usd, eth, num, short, since, wallet, toast, go, every, scoreBadge, EXPLORER, ICON, store } from './util.js';

export function render(el) {
  const addr = wallet.address;
  if (!addr) {
    el.innerHTML = `<div class="page" style="max-width:560px;text-align:center;padding-top:80px"><h1>Your portfolio</h1><p class="lead" style="margin:6px auto 22px">Connect a wallet, or paste any address to look at it. Koryfi only reads public chain data.</p>
      <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap"><button class="btn pri" type="button" id="c">Connect wallet</button></div>
      <form id="f" style="display:flex;gap:8px;margin-top:16px"><label class="field" style="flex:1;height:40px"><input id="a" placeholder="or paste 0x… to view" aria-label="Wallet address" spellcheck="false"></label><button class="btn" type="submit">View</button></form></div>`;
    el.querySelector('#c').addEventListener('click', () => wallet.connect());
    el.querySelector('#f').addEventListener('submit', (e) => {
      e.preventDefault();
      const a = el.querySelector('#a').value.trim().toLowerCase();
      if (!/^0x[0-9a-f]{40}$/.test(a)) return toast('That is not a wallet address');
      store.set('wallet', a); dispatchEvent(new Event('wallet'));
    });
    return null;
  }
  el.innerHTML = `<div class="page"><h1>Portfolio</h1><p class="lead mono">${addr} <a class="acc" href="${EXPLORER}/address/${addr}" target="_blank" rel="noopener">Explorer ${ICON.ext}</a></p>
    <div class="grid2" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr));margin-bottom:10px" id="sum"></div>
    <div class="grid2"><section class="panel"><div class="ph">Holdings</div><div class="tw" id="hold"><div class="empty">Loading…</div></div></section>
    <section class="panel"><div class="ph">Pons trades · 24h</div><div class="tw" id="tr"></div></section></div></div>`;
  const load = async () => {
    const j = await api('/api/portfolio?wallet=' + addr);
    const total = (j.eth_value_usd || 0) + j.rows.reduce((s, r) => s + (r.value_usd || 0), 0);
    el.querySelector('#sum').innerHTML = [['Net worth', usd(total)], ['ETH', eth(j.eth, 4)], ['Tokens', num(j.rows.length, 0)], ['Trades 24h', num(j.trades.length, 0)]].map(([a, b]) => `<div class="panel" style="padding:14px 16px"><small class="faint" style="font-weight:700">${a}</small><div class="mono" style="font-size:20px;font-weight:600">${b}</div></div>`).join('');
    el.querySelector('#hold').innerHTML = j.rows.length ? `<table class="t"><thead><tr><th>Token</th><th class="r">Amount</th><th class="r">Price</th><th class="r">Value</th><th class="r">Score</th></tr></thead><tbody>${j.rows.map((r) => `<tr class="row" data-go="/token/${r.token}"><td><div class="tok">${img(r.image, r.symbol, 'sm')}<b>${esc(r.symbol || '?')}</b><span>${esc(r.name || '')}</span></div></td><td class="r mono">${num(r.amount, 2)}</td><td class="r mono">${usd(r.price_usd)}</td><td class="r mono">${usd(r.value_usd)}</td><td class="r">${r.score != null ? scoreBadge({ score: r.score, band: r.score >= 70 ? 'strong' : r.score >= 45 ? 'fair' : 'weak' }) : ''}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">No tokens in this wallet.</div>';
    el.querySelector('#tr').innerHTML = j.trades.length ? `<table class="t"><tbody>${j.trades.map((x) => `<tr class="row" data-go="/token/${x.token}"><td class="mono dim">${since(x.ts)}</td><td><span class="side ${x.side}">${x.side}</span></td><td><b>${esc(x.symbol || '?')}</b></td><td class="r mono">${eth(x.eth, 4)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">No Pons trades in the last 24 hours.</div>';
  };
  el.addEventListener('click', (e) => { const r = e.target.closest('tr[data-go]'); if (r) go(r.dataset.go); });
  return every(15000, load);
}
