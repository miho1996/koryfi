// Tracker: follow wallets and see their Pons trades; leaderboard of the best traders today.
import { esc, api, img, usd, eth, num, short, since, store, toast, go, every, cls, EXPLORER, ICON, hTag } from './util.js';

export function render(el) {
  let list = store.get('tracked', []);
  el.innerHTML = `<div class="page"><h1>Wallet tracker</h1><p class="lead">Follow smart wallets. Their Pons buys and sells show up here the moment they land.</p>
    <div class="tp tp-track">
      <div class="side-col">
        <section class="panel"><div class="ph">Tracked wallets<span class="count">${list.length}/25</span></div>
          <form id="add" style="display:flex;gap:8px;padding:12px"><label class="field" style="flex:1;height:38px"><input id="w" placeholder="Paste a wallet address (0x…)" aria-label="Wallet address" spellcheck="false"></label><button class="btn pri" type="submit">Track</button></form>
          <div id="chips" style="display:flex;flex-wrap:wrap;gap:6px;padding:0 12px 12px"></div></section>
        <section class="panel"><div class="ph">Their trades<span class="sp"></span><span class="faint" id="upd"></span></div><div class="tw" id="trades"></div></section>
      </div>
      <section class="panel"><div class="ph">Top traders · 24h<span class="sp"></span><span class="faint">realised ETH</span></div><div class="tw" id="top" style="max-height:70vh;overflow:auto"></div></section>
    </div></div>`;
  const chips = () => {
    el.querySelector('#chips').innerHTML = list.length ? list.map((w) => `<span class="chip on">${short(w)}<button type="button" class="faint" data-rm="${w}" style="border:0;background:none;padding:0 0 0 4px" aria-label="Stop tracking">×</button></span>`).join('') : '<span class="faint">No wallets yet. Pick one from Top traders.</span>';
  };
  const load = async () => {
    const j = await api('/api/tracker?wallets=' + list.join(','));
    el.querySelector('#trades').innerHTML = j.trades.length ? `<table class="t"><thead><tr><th>Age</th><th>Wallet</th><th>Side</th><th>Token</th><th class="r">ETH</th><th class="r">USD</th><th></th></tr></thead><tbody>${j.trades.map((x) => `<tr class="row" data-go="/token/${x.token}"><td class="mono dim">${since(x.ts)}</td><td class="mono">${short(x.wallet)}${hTag(x.wallet)}</td><td><span class="side ${x.side}">${x.side}</span></td><td><div class="tok">${img(x.image, x.symbol, 'sm')}<b>${esc(x.symbol || '?')}</b></div></td><td class="r mono">${eth(x.eth, 4)}</td><td class="r mono">${usd(x.usd)}</td><td><a class="faint" href="${EXPLORER}/tx/${x.tx}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${ICON.ext}</a></td></tr>`).join('')}</tbody></table>` : `<div class="empty">${list.length ? 'No Pons trades from these wallets in the last 24 hours.' : 'Track a wallet to see its trades.'}</div>`;
    el.querySelector('#top').innerHTML = `<table class="t"><thead><tr><th>#</th><th>Wallet</th><th class="r">Net</th><th class="r">Trades</th><th></th></tr></thead><tbody>${j.top.map((t, i) => `<tr><td class="faint mono">${i + 1}</td><td class="mono"><a href="${EXPLORER}/address/${t.wallet}" target="_blank" rel="noopener">${short(t.wallet)}</a>${hTag(t.wallet)}</td><td class="r mono ${cls(t.net)}">${eth(t.net, 2)}</td><td class="r mono">${num(t.trades, 0)}</td><td>${list.includes(t.wallet) ? '<span class="faint">tracked</span>' : `<button class="chip" type="button" data-track="${t.wallet}">Track</button>`}</td></tr>`).join('')}</tbody></table>`;
    el.querySelector('#upd').textContent = new Date().toLocaleTimeString();
  };
  const save = () => { store.set('tracked', list); chips(); load(); el.querySelector('.ph .count').textContent = list.length + '/25'; };
  el.querySelector('#add').addEventListener('submit', (e) => {
    e.preventDefault();
    const w = el.querySelector('#w').value.trim().toLowerCase();
    if (!/^0x[0-9a-f]{40}$/.test(w)) return toast('That is not a wallet address');
    if (!list.includes(w)) list = [w, ...list].slice(0, 25);
    el.querySelector('#w').value = '';
    save();
  });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b?.dataset.rm) { list = list.filter((x) => x !== b.dataset.rm); save(); return; }
    if (b?.dataset.track) { list = [b.dataset.track, ...list].slice(0, 25); save(); toast('Tracking ' + short(b.dataset.track)); return; }
    const r = e.target.closest('tr[data-go]');
    if (r) go(r.dataset.go);
  });
  chips();
  return every(6000, load);
}
