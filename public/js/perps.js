// Perps terminal on Lighter (Robinhood Chain): chart, order book, trades, long/short ticket, whales.
import { $, esc, num, usd, pct, cls, toast, store, charts, chartTheme, CANDLE, go, ICON } from './util.js';
import { loadMarkets, bySym, subscribe, applyStats, candles, fmtPx, nextFunding, TF } from './lighter.js';
const WALLET_PERPS = 'https://robinhood.com/us/en/support/articles/robinhood-wallet-perpetual-futures/';

export async function render(el, [symArg]) {
  el.innerHTML = '<div class="empty" style="padding:80px">Loading markets…</div>';
  let list;
  try { list = await loadMarkets(); } catch { el.innerHTML = '<div class="doc"><h1>Perps are offline</h1><p>Could not reach Lighter. Try again in a moment.</p></div>'; return null; }
  const m = bySym(symArg || 'BTC') || list[0];
  if (!symArg || m.sym.toUpperCase() !== String(symArg).toUpperCase()) history.replaceState({}, '', '/perps/' + m.sym);
  const S = { tf: store.get('ptf', '15m'), side: 'long', type: 'market', lev: Math.min(store.get('lev', 10), m.maxLev), grp: 0, bookTab: 'book', acct: 'whales', asks: new Map(), bids: new Map(), trades: [], whales: [], tpsl: false };
  const favs = new Set(store.get('pfav', ['BTC', 'ETH']));

  el.innerHTML = `<div class="px">
    <div class="px-bar" id="bar"></div>
    <div class="px-chart"><div class="chart-tools"><div class="seg" id="tf">${Object.keys(TF).map((t) => `<button type="button" data-tf="${t}">${t}</button>`).join('')}</div><span class="sp"></span><span class="faint mono" id="ohlc"></span></div><div class="chart-wrap" id="chart"></div></div>
    <div class="px-book panel" style="border-radius:0;border:0"><div class="ph"><div class="tabs"><button type="button" data-bt="book">Order book</button><button type="button" data-bt="trades">Trades</button></div><span class="sp"></span><select id="grp" class="chip" aria-label="Price grouping"></select></div><div class="book" id="book"></div></div>
    <div class="px-trade" id="ticket"></div>
    <div class="px-acct"><div class="utabs">${['whales:Whales', 'positions:Your account'].map((x) => { const [k, l] = x.split(':'); return `<button type="button" data-acct="${k}">${l}</button>`; }).join('')}</div><div id="acct" class="tw" style="max-height:280px;overflow:auto"></div></div>
  </div>`;

  // ---------- header bar ----------
  const bar = () => {
    if (!el.isConnected || !$('#bar', el)) return;
    $('#bar', el).innerHTML = `<button class="mk" type="button" id="mk">${esc(m.sym)}-PERP <span class="tag">${m.maxLev}x</span> <span class="faint">▾</span></button>
      ${[['Mark', fmtPx(m.mark ?? m.last, m)], ['Index', fmtPx(m.index, m)], ['24h change', `<span class="${cls(m.chg)}">${pct(m.chg, 2)}</span>`], ['24h high / low', `${fmtPx(m.high, m)} / ${fmtPx(m.low, m)}`], ['24h volume', usd(m.vol)], ['Open interest', usd(m.oi)], ['Funding 1h / next', `<span class="${cls(m.fund)}">${m.fund != null ? (m.fund > 0 ? '+' : '') + m.fund.toFixed(4) + '%' : '—'}</span> <span class="faint">${nextFunding(m.fts)}</span>`]].map(([a, b]) => `<div class="st"><small>${a}</small><b>${b}</b></div>`).join('')}`;
  };

  // ---------- market picker ----------
  const picker = () => {
    document.querySelector('.mk-list')?.remove();
    const box = document.createElement('div');
    box.className = 'mk-list';
    box.innerHTML = `<label class="field"><input id="mq" placeholder="Search markets" aria-label="Search markets"></label><div class="tw"><table class="t"><thead><tr><th></th><th>Market</th><th class="r">Price</th><th class="r">24h</th><th class="r">Volume</th><th class="r">Funding</th></tr></thead><tbody id="mrows"></tbody></table></div>`;
    el.querySelector('.px').appendChild(box);
    const paint = () => {
      const q = box.querySelector('#mq').value.trim().toUpperCase();
      const rows = list.filter((x) => !q || x.sym.includes(q)).sort((a, b) => (favs.has(b.sym) - favs.has(a.sym)) || b.vol - a.vol);
      box.querySelector('#mrows').innerHTML = rows.map((x) => `<tr class="row" data-pick="${esc(x.sym)}"><td><button type="button" class="faint" data-fav="${esc(x.sym)}" style="border:0;background:none;color:${favs.has(x.sym) ? 'var(--accent)' : ''}" aria-label="Favourite">★</button></td><td><b>${esc(x.sym)}</b> <span class="faint">${x.maxLev}x</span></td><td class="r mono">${fmtPx(x.mark ?? x.last, x)}</td><td class="r mono ${cls(x.chg)}">${pct(x.chg, 2)}</td><td class="r mono">${usd(x.vol)}</td><td class="r mono ${cls(x.fund)}">${x.fund != null ? x.fund.toFixed(4) + '%' : '—'}</td></tr>`).join('');
    };
    box.querySelector('#mq').addEventListener('input', paint);
    box.addEventListener('click', (e) => {
      const f = e.target.closest('[data-fav]');
      if (f) { e.stopPropagation(); favs.has(f.dataset.fav) ? favs.delete(f.dataset.fav) : favs.add(f.dataset.fav); store.set('pfav', [...favs]); paint(); return; }
      const r = e.target.closest('[data-pick]');
      if (r) { box.remove(); go('/perps/' + r.dataset.pick); }
    });
    paint();
    box.querySelector('#mq').focus();
    setTimeout(() => addEventListener('pointerdown', function off(e) { if (!box.contains(e.target) && !e.target.closest('#mk')) { box.remove(); removeEventListener('pointerdown', off); } }), 0);
  };

  // ---------- order book ----------
  const tick = 10 ** -m.pd;
  const groups = [1, 10, 100, 1000].map((k) => +(tick * k).toFixed(m.pd)).filter((g) => g > 0);
  $('#grp', el).innerHTML = groups.map((g, i) => `<option value="${i}">${g}</option>`).join('');
  const levels = (map, asc, n) => {
    const g = groups[S.grp];
    const agg = new Map();
    for (const [p, s] of map) {
      const k = asc ? Math.ceil(p / g - 1e-9) * g : Math.floor(p / g + 1e-9) * g;
      agg.set(k, (agg.get(k) || 0) + s);
    }
    return [...agg.entries()].sort((a, b) => (asc ? a[0] - b[0] : b[0] - a[0])).slice(0, n);
  };
  let raf = 0;
  const schedule = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; paintBook(); ticketEst(); }); };
  const paintBook = () => {
    const b = $('#book', el);
    if (!b) return;
    el.querySelectorAll('[data-bt]').forEach((x) => x.classList.toggle('on', x.dataset.bt === S.bookTab));
    if (S.bookTab === 'trades') {
      b.innerHTML = `<div class="hd"><span>Price</span><span>Size</span><span>Time</span></div><div style="overflow:auto;flex:1">${S.trades.slice(0, 60).map((t) => `<div class="ln"><span style="color:var(--${t.buy ? 'up' : 'down'})">${fmtPx(t.p, m)}</span><span>${num(t.s, m.sd)}</span><span class="faint">${new Date(t.ts).toLocaleTimeString([], { hour12: false })}</span></div>`).join('')}</div>`;
      return;
    }
    const n = innerWidth < 760 ? 9 : 12;
    const asks = levels(S.asks, true, n), bids = levels(S.bids, false, n);
    let cum = 0; const askC = asks.map(([p, s]) => [p, s, (cum += s)]);
    cum = 0; const bidC = bids.map(([p, s]) => [p, s, (cum += s)]);
    const max = Math.max(askC.at(-1)?.[2] || 0, bidC.at(-1)?.[2] || 0) || 1;
    const ln = ([p, s, c]) => `<div class="ln"><i style="width:${(c / max) * 100}%"></i><span>${fmtPx(p, m)}</span><span>${num(s, m.sd)}</span><span>${num(c, m.sd)}</span></div>`;
    const ba = asks[0]?.[0], bb = bids[0]?.[0];
    const spread = ba && bb ? ba - bb : null;
    b.innerHTML = `<div class="hd"><span>Price</span><span style="text-align:right">Size (${esc(m.sym)})</span><span style="text-align:right">Total</span></div>
      <div class="asks">${askC.map(ln).join('')}</div>
      <div class="mid"><span>Spread</span><span class="mono">${spread != null ? fmtPx(spread, m) : '—'}</span><span class="mono">${spread != null ? ((spread / ba) * 100).toFixed(3) + '%' : ''}</span></div>
      <div class="bids">${bidC.map(ln).join('')}</div>`;
  };
  const applyBook = (d) => {
    const ob = d.order_book || {};
    if (d.type === 'subscribed/order_book') { S.asks.clear(); S.bids.clear(); }
    for (const a of ob.asks || []) { const p = Number(a.price), s = Number(a.size); if (s > 0) S.asks.set(p, s); else S.asks.delete(p); }
    for (const a of ob.bids || []) { const p = Number(a.price), s = Number(a.size); if (s > 0) S.bids.set(p, s); else S.bids.delete(p); }
    schedule();
  };

  // ---------- ticket ----------
  const ticket = () => {
    $('#ticket', el).innerHTML = `
      <b>Order calculator</b>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px"><button class="chip on" type="button">Cross</button><button class="chip" type="button" id="levBtn">${S.lev}x</button></div>
      <div class="lev"><input type="range" min="1" max="${m.maxLev}" value="${S.lev}" id="lev" aria-label="Leverage"><b class="mono">${S.lev}x</b></div>
      <div class="ls"><button type="button" class="long ${S.side === 'long' ? 'on' : ''}" data-side="long">Long</button><button type="button" class="short ${S.side === 'short' ? 'on' : ''}" data-side="short">Short</button></div>
      <div class="tabs"><button type="button" data-type="market" class="${S.type === 'market' ? 'on' : ''}">Market</button><button type="button" data-type="limit" class="${S.type === 'limit' ? 'on' : ''}">Limit</button></div>
      ${S.type === 'limit' ? `<label class="field"><span class="faint">Price</span><input id="lpx" inputmode="decimal" value="${(m.mark ?? m.last ?? '')}"><span class="dim mono">USDG</span></label>` : ''}
      <label class="field"><span class="faint">Size</span><input id="sz" inputmode="decimal" placeholder="0.00"><span class="dim mono">USDG</span></label>
      <div class="presets">${[100, 500, 1000, 5000].map((p) => `<button type="button" data-sz="${p}">$${num(p, 0)}</button>`).join('')}</div>
      <label style="display:flex;align-items:center;gap:8px;color:var(--dim)"><input type="checkbox" id="tpsl" ${S.tpsl ? 'checked' : ''}> Take profit / Stop loss</label>
      ${S.tpsl ? '<div class="grid2" style="gap:6px"><label class="field" style="height:38px"><span class="faint">TP</span><input inputmode="decimal" placeholder="Price"></label><label class="field" style="height:38px"><span class="faint">SL</span><input inputmode="decimal" placeholder="Price"></label></div>' : ''}
      <dl class="rows" id="est"></dl>
      <a class="btn ${S.side === 'long' ? 'brand' : 'pri'} big-btn" href="${WALLET_PERPS}" target="_blank" rel="noopener">${S.side === 'long' ? 'Long' : 'Short'} ${esc(m.sym)} in Robinhood Wallet ${ICON.ext}</a>
      <p class="note">Perps on Robinhood Chain run on Lighter and are signed inside Robinhood Wallet, so orders are placed there. Use this ticket to size the trade, see the fill against the live book and the liquidation price first. Leverage can lose more than you expect.</p>`;
    ticketEst();
  };
  const fill = (usdSize) => {
    // walk the book for an estimated average fill
    const book = S.side === 'long' ? [...S.asks.entries()].sort((a, b) => a[0] - b[0]) : [...S.bids.entries()].sort((a, b) => b[0] - a[0]);
    let left = usdSize, base = 0;
    for (const [p, s] of book) { const take = Math.min(left, p * s); base += take / p; left -= take; if (left <= 0) break; }
    return base > 0 && left <= 0 ? usdSize / base : book[0]?.[0] ?? null;
  };
  const ticketEst = () => {
    const box = $('#est', el);
    if (!box) return;
    const margin = Number($('#sz', el)?.value) || 0;
    const value = margin * S.lev;
    const px = S.type === 'limit' ? Number($('#lpx', el)?.value) || null : (value ? fill(value) : (S.side === 'long' ? Math.min(...S.asks.keys()) : Math.max(...S.bids.keys())));
    const mm = 0.6 / m.maxLev;
    const liq = px && value ? (S.side === 'long' ? px * (1 - 1 / S.lev + mm) : px * (1 + 1 / S.lev - mm)) : null;
    const slip = px && m.mark ? Math.abs(px / m.mark - 1) * 100 : null;
    box.innerHTML = [['Est. fill price', isFinite(px) ? fmtPx(px, m) : '—'], ['Order value', value ? usd(value, false) : '—'], ['Margin required', margin ? usd(margin, false) : '—'], ['Liquidation price (est.)', liq ? fmtPx(liq, m) : '—'], ['Slippage', `Est. ${slip != null && value ? slip.toFixed(3) + '%' : '—'} / ${store.get('slip', 0.5)}%`], ['Fees', '0% Koryfi + 0% Lighter']].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  };

  // ---------- account / whales ----------
  const acct = () => {
    el.querySelectorAll('[data-acct]').forEach((b) => b.classList.toggle('on', b.dataset.acct === S.acct));
    const box = $('#acct', el);
    if (!box) return;
    if (S.acct === 'whales') {
      box.innerHTML = S.whales.length ? `<table class="t"><thead><tr><th>Time</th><th>Side</th><th class="r">Price</th><th class="r">Size</th><th class="r">Value</th><th>Type</th></tr></thead><tbody>${S.whales.slice(0, 60).map((w) => `<tr><td class="mono dim">${new Date(w.ts).toLocaleTimeString([], { hour12: false })}</td><td><span class="side ${w.buy ? 'buy' : 'sell'}">${w.buy ? 'buy' : 'sell'}</span></td><td class="r mono">${fmtPx(w.p, m)}</td><td class="r mono">${num(w.s, m.sd)}</td><td class="r mono">${usd(w.usd)}</td><td>${w.liq ? '<span class="down">liquidation</span>' : 'trade'}</td></tr>`).join('')}</tbody></table>` : `<div class="empty">Watching ${esc(m.sym)} for trades over $10K and liquidations…</div>`;
    } else box.innerHTML = `<div class="empty">Your positions, orders and history live in Robinhood Wallet, where Lighter perps are signed. <a class="acc" href="${WALLET_PERPS}" target="_blank" rel="noopener">How to open a position</a></div>`;
  };

  // ---------- chart ----------
  const LW = await charts();
  const chart = LW.createChart($('#chart', el), { ...chartTheme(), autoSize: true });
  const cs = chart.addCandlestickSeries({ ...CANDLE, priceFormat: { type: 'price', precision: Math.min(m.pd, 6), minMove: tick } });
  const vs = chart.addHistogramSeries({ priceScaleId: 'v', priceFormat: { type: 'volume' } });
  chart.priceScale('v').applyOptions({ scaleMargins: { top: 0.84, bottom: 0 } });
  let bars = [];
  const loadChart = async () => {
    el.querySelectorAll('[data-tf]').forEach((b) => b.classList.toggle('on', b.dataset.tf === S.tf));
    bars = await candles(m, S.tf).catch(() => []);
    cs.setData(bars.map(({ value, ...b }) => b));
    vs.setData(bars.map((b) => ({ time: b.time, value: b.value, color: b.close >= b.open ? 'rgba(95,211,141,.3)' : 'rgba(255,92,71,.3)' })));
    chart.timeScale().fitContent();
  };
  chart.subscribeCrosshairMove((p) => {
    const d = p?.seriesData?.get(cs);
    $('#ohlc', el).textContent = d ? `O ${fmtPx(d.open, m)}  H ${fmtPx(d.high, m)}  L ${fmtPx(d.low, m)}  C ${fmtPx(d.close, m)}` : '';
  });
  const candleTick = (p, usdAmt, tsMs) => {
    if (!bars.length) return;
    const step = TF[S.tf], t = Math.floor(tsMs / 1000 / step) * step, last = bars[bars.length - 1];
    if (t === last.time) { last.high = Math.max(last.high, p); last.low = Math.min(last.low, p); last.close = p; last.value += usdAmt; } else if (t > last.time) bars.push({ time: t, open: last.close, high: Math.max(last.close, p), low: Math.min(last.close, p), close: p, value: usdAmt }); else return;
    const b = bars[bars.length - 1];
    cs.update({ time: b.time, open: b.open, high: b.high, low: b.low, close: b.close });
    vs.update({ time: b.time, value: b.value, color: b.close >= b.open ? 'rgba(95,211,141,.3)' : 'rgba(255,92,71,.3)' });
  };

  // ---------- events ----------
  el.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.id === 'mk') return picker();
    if (t.dataset.tf) { S.tf = t.dataset.tf; store.set('ptf', S.tf); loadChart(); }
    if (t.dataset.bt) { S.bookTab = t.dataset.bt; paintBook(); }
    if (t.dataset.acct) { S.acct = t.dataset.acct; acct(); }
    if (t.dataset.side) { S.side = t.dataset.side; ticket(); }
    if (t.dataset.type) { S.type = t.dataset.type; ticket(); }
    if (t.dataset.sz) { $('#sz', el).value = t.dataset.sz; ticketEst(); }
  });
  el.addEventListener('input', (e) => {
    if (e.target.id === 'lev') { S.lev = Number(e.target.value); store.set('lev', S.lev); e.target.nextElementSibling.textContent = S.lev + 'x'; $('#levBtn', el).textContent = S.lev + 'x'; ticketEst(); }
    if (e.target.id === 'sz' || e.target.id === 'lpx') ticketEst();
  });
  el.addEventListener('change', (e) => {
    if (e.target.id === 'grp') { S.grp = Number(e.target.value); paintBook(); }
    if (e.target.id === 'tpsl') { S.tpsl = e.target.checked; ticket(); }
  });

  bar(); ticket(); acct(); paintBook();
  await loadChart();
  const offs = [
    subscribe('market_stats/all', (d) => { applyStats(d); bar(); }),
    subscribe('order_book/' + m.id, applyBook),
    subscribe('trade/' + m.id, (d) => {
      const fresh = [...(d.trades || []), ...(d.liquidation_trades || [])];
      if (d.type === 'subscribed/trade') S.trades = [];
      for (const t of fresh) {
        const x = { p: +t.price, s: +t.size, usd: +t.usd_amount, buy: !!t.is_maker_ask, ts: +t.timestamp, liq: t.type === 'liquidation' };
        S.trades.unshift(x);
        if (x.usd >= 10000 || x.liq) S.whales.unshift(x);
        if (d.type === 'update/trade') candleTick(x.p, x.usd, x.ts);
      }
      S.trades.sort((a, b) => b.ts - a.ts); S.trades.length = Math.min(S.trades.length, 80);
      S.whales.sort((a, b) => b.ts - a.ts); S.whales.length = Math.min(S.whales.length, 100);
      if (S.bookTab === 'trades') schedule();
      if (S.acct === 'whales') acct();
    }),
  ];
  const clock = setInterval(bar, 1000);
  document.title = `${m.sym}-PERP · Koryfi`;
  return () => { offs.forEach((f) => f()); clearInterval(clock); chart.remove(); document.querySelector('.mk-list')?.remove(); document.title = 'Koryfi · AI terminal for Robinhood Chain'; };
}
