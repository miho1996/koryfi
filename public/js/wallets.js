// Top wallets: the wallets with the most net ETH out of Pons across indexed trades.
import { esc, api, short, usd, eth, num, EXPLORER, ICON, hTag } from './util.js';

export function render(el) {
  el.innerHTML = `<div class="page" style="max-width:920px">
    <h1>Top wallets</h1>
    <p class="lead">Wallets that took the most ETH out of Pons across the trades we have indexed. This is net flow, not profit: a wallet can still hold tokens it never sold.</p>
    <section class="panel" style="padding:0;overflow:auto"><table class="t" id="wt"><tr><td class="dim" style="padding:18px">Loading…</td></tr></table></section>
    <p class="dim" style="font-size:13px">Data is partial while the chain RPC is rate-limited. Wallets are public addresses. Not financial advice.</p></div>`;
  let alive = true;
  (async () => {
    try {
      const { top, eth_usd: ethUsd } = await api('/api/tracker?wallets=');
      if (!alive) return;
      const rows = (top || []).map((w, i) => `<tr>
        <td class="mono dim">${i + 1}</td>
        <td><a class="mono" href="${EXPLORER}/address/${esc(w.wallet)}" target="_blank" rel="noopener">${short(w.wallet)} ${ICON.ext}</a>${hTag(w.wallet)}</td>
        <td class="num">${num(w.trades, 0)}</td>
        <td class="num">${num(w.tokens, 0)}</td>
        <td class="num">${eth(w.net, 3)} Ξ</td>
        <td class="num dim">${w.net_usd != null ? usd(w.net_usd) : (ethUsd ? usd(w.net * ethUsd) : '—')}</td></tr>`).join('');
      el.querySelector('#wt').innerHTML = `<tr><th>#</th><th>Wallet</th><th>Trades</th><th>Tokens</th><th>Net ETH</th><th>Net USD</th></tr>${rows || '<tr><td class="dim" style="padding:18px">No trades indexed yet.</td></tr>'}`;
    } catch (e) {
      if (alive) el.querySelector('#wt').innerHTML = `<tr><td class="dim" style="padding:18px">Could not load: ${esc(e.message)}</td></tr>`;
    }
  })();
  return () => { alive = false; };
}
