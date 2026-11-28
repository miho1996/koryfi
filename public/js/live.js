// Live: every bonding-curve trade on Robinhood Chain as it lands (server-sent events).
import { esc, api, img, usd, eth, num, short, since, ICON, store, go, EXPLORER, hTag } from './util.js';

export function render(el) {
  const f = store.get('liveFilter', { side: 'all', min: 0 });
  const rows = [];
  let paused = false, stats = { n: 0, buy: 0, sell: 0 };
  el.innerHTML = `<div class="page"><h1>Live</h1><p class="lead">Every Pons buy and sell, the second it hits the chain. Whales over 1 ETH glow, dev sells flash red.</p>
    <section class="panel">
      <div class="ph"><span class="live" style="color:var(--up);display:inline-flex;align-items:center;gap:6px"><span class="dot"></span>Streaming</span>
        <span class="faint mono hm" id="ctr"></span><span class="sp"></span>
        <div class="seg">${['all', 'buy', 'sell', 'dev'].map((s) => `<button type="button" data-side="${s}">${s}</button>`).join('')}</div>
        <div class="seg">${[0, 0.1, 0.5, 1].map((m) => `<button type="button" data-min="${m}">${m ? '≥' + m + ' Ξ' : 'any'}</button>`).join('')}</div>
        <button class="chip" type="button" id="pause">Pause</button></div>
      <div class="trow faint" style="font-weight:700;font-size:11px"><span>Age</span><span>Side</span><span>Token</span><span class="r">ETH</span><span class="r hm">USD</span><span class="r hm">Market cap</span><span class="wl">Wallet</span></div>
      <div class="feed" id="feed"></div>
    </section></div>`;
  const seg = () => {
    el.querySelectorAll('[data-side]').forEach((b) => b.classList.toggle('on', b.dataset.side === f.side));
    el.querySelectorAll('[data-min]').forEach((b) => b.classList.toggle('on', Number(b.dataset.min) === f.min));
  };
  const line = (x, isNew) => `<div class="trow ${x.eth >= 1 ? 'whale' : ''} ${x.dev && x.side === 'sell' ? 'devsell' : ''} ${isNew ? 'flash' : ''}" data-go="/token/${x.token}" style="cursor:pointer">
    <span class="mono dim" data-ts="${x.ts}">${since(x.ts)}</span><span class="side ${x.side}">${x.dev ? `<span class="devtag">DEV</span> ` : ''}${x.side}</span>
    <span class="tok">${img(x.image, x.symbol, 'sm')}<b>${esc(x.symbol || '?')}</b></span>
    <span class="mono" style="text-align:right">${eth(x.eth, 4)}</span><span class="mono hm" style="text-align:right">${usd(x.usd)}</span><span class="mono hm dim" style="text-align:right">${usd(x.mcap_usd)}</span>
    <a class="mono dim wl" href="${EXPLORER}/tx/${x.tx}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${short(x.wallet)} ${ICON.ext}</a>${hTag(x.wallet)}</div>`;
  const ok = (x) => (f.side === 'all' || x.side === f.side || (f.side === 'dev' && x.dev)) && x.eth >= f.min;
  const paint = () => {
    const list = rows.filter(ok).slice(0, 200);
    el.querySelector('#feed').innerHTML = list.length ? list.map((x) => line(x, false)).join('') : '<div class="empty">Waiting for trades…</div>';
    el.querySelector('#ctr').textContent = `${num(stats.n, 0)} trades this session · ${stats.buy} buys · ${stats.sell} sells`;
  };
  const add = (x) => {
    rows.unshift(x); if (rows.length > 600) rows.length = 600;
    stats.n += 1; stats[x.side] += 1;
    if (paused || !ok(x)) return;
    const feed = el.querySelector('#feed');
    feed.querySelector('.empty')?.remove();
    feed.insertAdjacentHTML('afterbegin', line(x, true));
    while (feed.children.length > 200) feed.lastElementChild.remove();
    el.querySelector('#ctr').textContent = `${num(stats.n, 0)} trades this session · ${stats.buy} buys · ${stats.sell} sells`;
  };
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b?.dataset.side) { f.side = b.dataset.side; store.set('liveFilter', f); seg(); paint(); return; }
    if (b?.dataset.min) { f.min = Number(b.dataset.min); store.set('liveFilter', f); seg(); paint(); return; }
    if (b?.id === 'pause') { paused = !paused; b.textContent = paused ? 'Resume' : 'Pause'; if (!paused) paint(); return; }
    const r = e.target.closest('[data-go]');
    if (r) go(r.dataset.go);
  });
  seg();
  api('/api/live?limit=200').then(({ trades }) => { rows.push(...trades); paint(); }).catch(paint);
  const es = new EventSource('/api/stream');
  es.onmessage = (m) => { try { add(JSON.parse(m.data)); } catch { /* ignore */ } };
  const tick = setInterval(() => el.querySelectorAll('[data-ts]').forEach((s) => { s.textContent = since(Number(s.dataset.ts)); }), 1000);
  return () => { es.close(); clearInterval(tick); };
}
