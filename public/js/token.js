// Token page: header, live chart, buy/sell on the bonding curve, safety read and on-chain tabs.
import { $, esc, api, img, usd, eth, small, ago, since, pct, cls, num, short, ICON, socials, scoreBadge, every, toast, copy, store, charts, chartTheme, CANDLE, EXPLORER, go, wallet, officialTag, isTokenCopy, OFFICIAL, xTag, hTag } from './util.js';
import { canTrade, inPool, buy, sell, quoteBuyV, quoteSellV, ethBalance, tokenBalance, decimals, toUnits, fromUnits, txLink, dexLink } from './chain.js';
import { myFee } from './holder.js';
import { dnaCard, verdictLine } from './dna.js';
import { share } from './card.js';

const FLAG = {
  dev_sold: ['bad', 'Creator sold', 'The wallet that launched it has already sold.'],
  dev_heavy: ['mid', 'Creator holds a lot', 'The creator still holds more than 8% of supply.'],
  snipers: ['bad', 'Heavy sniping', 'Wallets bought over 15% of supply in the first blocks.'],
  top10_heavy: ['mid', 'Concentrated', 'The top 10 wallets hold most of the supply.'],
  few_buyers: ['mid', 'Few buyers', 'Fewer than 5 wallets have bought so far.'],
  serial_dumper: ['bad', 'Dev has dumped before', 'This dev sold out of two or more earlier launches.'],
};

export async function render(el, [addr]) {
  addr = addr.toLowerCase();
  el.innerHTML = `<div class="tp"><div class="side-col"><div class="panel"><div class="tp-head"><span class="av lg skel"></span><div><div class="skel" style="width:180px;height:20px"></div></div></div></div><div class="panel"><div class="chart-wrap skel"></div></div></div><div class="side-col"><div class="panel skel" style="height:320px"></div></div></div>`;
  let v;
  try { v = await api('/api/token/' + addr); } catch (e) {
    el.innerHTML = `<div class="doc"><h1>Token not found</h1><p>${esc(e.message)}. Check the address, or <a class="acc" href="/board" data-link>open the board</a>.</p></div>`;
    return null;
  }
  if (isTokenCopy(v)) toast(`${v.symbol} at ${short(v.token)} is not the official token. The official one is ${short(OFFICIAL)}.`, { ms: 9000 });
  const state = { tf: v.graduated || v.external ? '15m' : '1m', unit: store.get('unit', 'usd'), metric: store.get('metric', 'price'), tab: 'trades', side: 'buy' };
  const ethUsd = () => v.eth_usd || null;

  el.innerHTML = `<div class="tp">
    <div class="side-col">
      <section class="panel">
        <div class="tp-head" id="head"></div>
        <div class="kpis" id="kpis"></div>
      </section>
      <section class="panel">
        <div class="chart-tools">
          <div class="seg" id="tf">${(v.graduated || v.external ? ['5m', '15m', '1h', '4h', '1d'] : ['1m', '5m', '15m', '1h']).map((t) => `<button type="button" data-tf="${t}">${t}</button>`).join('')}</div>
          <div class="seg" id="metric"><button type="button" data-m="price">Price</button><button type="button" data-m="mcap">MC</button></div>
          ${v.graduated || v.external ? '' : '<div class="seg" id="unit"><button type="button" data-u="usd">USD</button><button type="button" data-u="eth">ETH</button></div>'}
          <span class="sp"></span><span class="faint" id="chartNote"></span>
        </div>
        <div class="chart-wrap" id="chart"></div>
      </section>
      ${v.external ? '' : `<section class="panel">
        <div class="utabs" id="tabs">${['trades:Trades', 'holders:Holders', 'traders:Top traders', 'snipers:Snipers', 'creator:Dev DNA'].map((x) => { const [k, l] = x.split(':'); return `<button type="button" data-tab="${k}">${l}</button>`; }).join('')}</div>
        <div class="tw" id="tabBody" style="max-height:460px;overflow:auto"></div>
      </section>`}
    </div>
    <div class="side-col">
      <section class="panel trade-box" id="tradeBox"></section>
      ${v.external ? '' : '<section class="panel trade-box" id="safety"></section>'}
      <section class="panel trade-box" id="about"></section>
    </div>
  </div>`;

  const head = () => {
    $('#head', el).innerHTML = `${img(v.image, v.symbol, 'lg')}
      <div style="min-width:0;flex:1">
        <h1>${esc(v.symbol)} <span class="dim" style="font-weight:600;font-size:15px">${esc(v.name)}</span> ${v.external ? '' : scoreBadge(v)} ${officialTag(v)}${xTag(v)}</h1>
        <div class="sub"><button class="copy" type="button" data-copy="${v.token}">${short(v.token)} ${ICON.copy}</button>
          ${v.external ? '<span class="pill" style="background:var(--panel2)">Pool token</span>' : `<span class="pill" style="background:${v.graduated ? 'var(--up-bg);color:var(--up)' : 'var(--accent-bg);color:var(--accent2)'}">${v.graduated ? 'In pool' : 'On curve'}</span><span>${ago(v.age_s)} old</span>`}
          ${socials(v)}<a class="dim" href="${EXPLORER}/token/${v.token}" target="_blank" rel="noopener">Explorer ${ICON.ext}</a></div>
      </div>
      <div style="text-align:right"><div class="mono" style="font-size:22px;font-weight:600">${price()}</div>
        ${v.external ? '' : `<div class="mono ${cls(v.chg_1h)}">${pct(v.chg_1h)} 1h</div>`}</div>`;
    const k = v.external
      ? [['Price', usd(v.price_usd)], ['FDV', usd(v.mcap_usd)], ['Liquidity', usd(v.liq_usd)], ['Volume 24h', usd(v.vol_24h_usd)]]
      : [['Market cap', usd(v.mcap_usd ?? null)], [v.graduated ? 'Liquidity' : 'Bonding', v.graduated ? usd(v.liq_usd) : `${v.progress}%`], ['Volume 24h', v.vol_24h_usd != null ? usd(v.vol_24h_usd) : eth(v.vol_24h, 2)], ['Holders', num(v.holders, 0)], ['Buyers', num(v.buyers, 0)], ['Txns', num(v.buys + v.sells, 0)], ['Top 10', v.top10_pct + '%'], ['Fees paid', eth(v.fees_eth, 3)]];
    $('#kpis', el).innerHTML = k.map(([a, b]) => `<div><small>${a}</small><b>${b}</b></div>`).join('');
  };
  const price = () => (v.price_usd != null ? usd(v.price_usd) : v.price_eth != null ? small(v.price_eth) + ' Ξ' : '—');

  const tradable = () => canTrade(v);
  const tradeBox = () => {
    if (!tradable()) {
      const why = v.external || v.graduated
        ? 'This token has left the bonding curve and trades in a DEX pool.'
        : `This curve is paired with ${esc(v.quote_symbol || 'a token')}, not ETH. Trade it in Robinhood Wallet or on Pons.`;
      $('#tradeBox', el).innerHTML = `<b>Trade ${esc(v.symbol)}</b><p class="note" style="font-size:13px">${why}</p>
        <a class="btn pri big-btn" href="${dexLink(v)}" target="_blank" rel="noopener">${v.pool ? 'Trade on DEX' : 'Open in explorer'} ${ICON.ext}</a>
        <dl class="rows"><div><dt>Price</dt><dd>${price()}</dd></div>${v.liq_usd ? `<div><dt>Liquidity</dt><dd>${usd(v.liq_usd)}</dd></div>` : ''}</dl>`;
      return;
    }
    const presets = state.side === 'buy' ? store.get('presets', [0.01, 0.05, 0.1, 0.5]) : [25, 50, 75, 100];
    $('#tradeBox', el).innerHTML = `
      <div class="bs" role="tablist"><button type="button" class="buy ${state.side === 'buy' ? 'on' : ''}" data-side="buy">Buy</button><button type="button" class="sell ${state.side === 'sell' ? 'on' : ''}" data-side="sell">Sell</button></div>
      <label class="field"><input id="amt" inputmode="decimal" placeholder="${state.side === 'buy' ? '0.0' : '100'}" aria-label="${state.side === 'buy' ? 'ETH to spend' : 'Percent of your bag'}"><span class="dim">${state.side === 'buy' ? 'ETH' : '% of bag'}</span></label>
      <div class="presets">${presets.map((p) => `<button type="button" data-p="${p}">${p}${state.side === 'buy' ? ' Ξ' : '%'}</button>`).join('')}</div>
      <dl class="rows"><div><dt>You get (est.)</dt><dd id="est">—</dd></div><div><dt>${state.side === 'buy' ? 'Your ETH' : 'Your ' + esc(v.symbol)}</dt><dd id="bal">${wallet.address ? '…' : 'Connect wallet'}</dd></div><div><dt>Slippage</dt><dd><a class="acc" href="/settings" data-link>${store.get('slip', 5)}%</a></dd></div>${inPool(v) ? '<div><dt>Pool + router fees</dt><dd>in the estimate</dd></div>' : '<div><dt>Curve fee</dt><dd>3%</dd></div>'}<div><dt>Platform fee</dt><dd id="pfee" class="up">0%</dd></div></dl>
      <button class="btn ${state.side === 'buy' ? 'brand' : 'pri'} big-btn" type="button" data-trade>${state.side === 'buy' ? 'Buy' : 'Sell'} ${esc(v.symbol)}</button>
      <p class="note">${inPool(v) ? 'Routed through the Pons router into the token\'s pool, the same route pons.family uses. Your wallet signs it on Robinhood Chain. Meme tokens are high risk: you can lose everything you put in.' : 'Your wallet signs the trade on Robinhood Chain. Bonding-curve tokens are high risk: you can lose everything you put in.'}</p>`;
    showBal(); showFee();
  };
  const showBal = async () => {
    const b = $('#bal', el), who = wallet.address;
    if (!b || !who || !tradable()) return;
    try {
      if (state.side === 'buy') b.textContent = fromUnits(await ethBalance(who)).toFixed(4) + ' Ξ';
      else { state.bag = await tokenBalance(v.token, who); b.textContent = num(fromUnits(state.bag, await decimals(v.token)), 0); }
    } catch { b.textContent = '—'; }
  };
  let estT = 0;
  const estimate = () => {
    clearTimeout(estT);
    const out = $('#est', el);
    const raw = $('#amt', el)?.value;
    if (!out || !tradable()) return;
    if (!(Number(raw) > 0)) { out.textContent = '—'; return; }
    out.textContent = '…';
    estT = setTimeout(async () => {
      try {
        const dec = await decimals(v.token);
        if (state.side === 'buy') {
          const got = await quoteBuyV(v, toUnits(raw), wallet.address);
          out.textContent = num(fromUnits(got, dec), 0) + ' ' + v.symbol;
        } else {
          const bag = state.bag ?? (wallet.address ? await tokenBalance(v.token, wallet.address) : 0n);
          if (!bag) { out.textContent = `${Math.min(100, Number(raw))}% of your bag`; return; }
          const amt = (bag * BigInt(Math.round(Math.min(100, Number(raw)) * 100))) / 10000n;
          const q = await quoteSellV(v, amt, wallet.address);
          out.textContent = q == null ? 'shown after approval' : eth(fromUnits(q), 5);
        }
      } catch { out.textContent = '—'; }
    }, 250);
  };
  const showFee = async () => {
    const d = $('#pfee', el); if (!d) return;
    const f = await myFee();
    if (f.bps > 0) { d.className = ''; d.innerHTML = `${+(f.bps / 100).toFixed(2)}% · <a class="acc" href="/holders" data-link>0% for holders</a>`; }
    else { d.className = 'up'; d.textContent = f.reason === 'holder' ? '0% · holder' : '0%'; }
  };
  const trade = async (btn) => {
    const raw = $('#amt', el)?.value || (state.side === 'sell' ? '100' : '');
    btn.disabled = true; const label = btn.textContent; btn.textContent = 'Confirm in wallet…';
    try {
      const fee = await myFee();
      const r = state.side === 'buy' ? await buy(v, raw, fee) : await sell(v, raw, fee);
      const feeNote = r.fee > 0 ? (r.feeTx === 'skipped' ? ' · fee skipped' : r.feeTx === 'failed' ? ' · fee not sent' : ` · fee ${eth(r.fee, 6)}`) : '';
      toast(`${state.side === 'buy' ? 'Bought' : 'Sold'} ${esc(v.symbol)}: ${state.side === 'buy' ? num(r.out, 0) + ' ' + esc(v.symbol) : eth(r.out, 5)}${feeNote} · <a class="acc" href="${txLink(r.hash)}" target="_blank" rel="noopener">View tx</a>`, { html: true, ms: 7000 });
      $('#amt', el).value = ''; estimate(); showBal();
    } catch (e) {
      const msg = e.code === 4001 || /reject|denied|cancel/i.test(e.message || '') ? 'Cancelled in wallet' : e.message;
      toast(e.hash ? `${esc(msg)} · <a class="acc" href="${txLink(e.hash)}" target="_blank" rel="noopener">View tx</a>` : esc(msg), { html: true, ms: 6000 });
    } finally { btn.disabled = false; btn.textContent = label; }
  };

  // Dev DNA: loaded once in the background, then shown in the Safety read and the Dev DNA tab
  let dna = null;
  const dnaLine = () => {
    if (!dna) return '';
    const [k, t, d] = verdictLine(dna);
    return `<button type="button" class="flag ${k}" data-tab="creator" style="width:100%;text-align:left;cursor:pointer;margin-top:8px"><i></i><div><b>${t}</b><div class="faint">${d}${dna.funding?.found ? ` · funded by ${dna.funding.kind === 'dev' ? 'another dev' : dna.funding.kind}` : ''}</div></div></button>`;
  };
  const loadDna = async () => {
    if (!v.creator || v.external) return;
    try {
      dna = await api('/api/dna?addr=' + v.token);
      if (!dna.funding) dna = await api('/api/dna?addr=' + v.token).catch(() => dna);
    } catch { return; }
    const l = $('#dnaLine', el); if (l) l.innerHTML = dnaLine();
    if (state.tab === 'creator') tabBody();
  };
  const safety = () => {
    if (!$('#safety', el)) return;
    const flags = v.flags.map((f) => FLAG[f]).filter(Boolean);
    const good = [];
    if (v.buyers >= 25) good.push(['ok', 'Real demand', `${v.buyers} different wallets have bought.`]);
    if (!v.dev_sold) good.push(['ok', 'Creator has not sold', `Creator holds ${v.dev_pct}% of supply.`]);
    if (v.burned_pct > 0) good.push(['ok', 'Supply burned', `${v.burned_pct}% of supply sits in the dead address for good.`]);
    const xc = v.x_check || {};
    if (xc.status === 'mismatch') flags.unshift(['bad', 'Fake X', `The token links @${esc(xc.token_handle)}, but its creator's Pons profile is linked to @${esc(xc.linked_handle)}. Whoever launched it does not own that X account.`]);
    else if (xc.status === 'copied') flags.unshift(['bad', 'Fake X', `The token links @${esc(xc.token_handle)}, but that X account is linked on Pons by a different wallet (${xc.owner.slice(0, 6)}…${xc.owner.slice(-4)}). This looks like a copy of someone else's project.`]);
    else if (xc.status === 'match') good.push(['ok', 'X linked', `The creator linked @${esc(xc.token_handle)} on their Pons profile, so the X account is theirs.`]);
    else if (xc.status === 'unlinked') flags.push(['mid', 'X not linked', `The token links @${esc(xc.token_handle)}, but its creator has not linked any X account on Pons, so it can't be confirmed as theirs.`]);
    else if (v.x || v.site) good.push(['ok', 'Has socials', 'Links were set at launch.']);
    $('#safety', el).innerHTML = `<div class="ph" style="margin:-12px -12px 0;border-radius:14px 14px 0 0">${ICON.shield} Safety read <span class="sp"></span><button class="chip" type="button" data-share>Share card</button>${scoreBadge(v)}</div>
      ${[...flags, ...good].map(([k, t, d]) => `<div class="flag ${k}"><i></i><div><b>${t}</b><div class="faint">${d}</div></div></div>`).join('')}
      <dl class="rows"><div><dt>Snipers (first 2 blocks)</dt><dd>${v.snipe_pct}%</dd></div><div><dt>Creator bought</dt><dd>${eth(v.dev_buy, 3)}</dd></div><div><dt>Creator launches</dt><dd>${v.creator_history?.launches ?? '—'} · ${v.creator_history?.graduated ?? 0} graduated</dd></div></dl>
      <div id="dnaLine">${dnaLine()}</div>
      <a class="btn" href="/ask?token=${v.token}" data-link>${ICON.ai} Full AI read</a>`;
  };
  const about = () => {
    $('#about', el).innerHTML = `<b>About</b><p class="dim" style="margin:0">${esc(v.description || (v.external ? 'A token trading in a Robinhood Chain pool.' : 'No description was set at launch.'))}</p>
      ${v.external ? '' : `<div><div class="rows"><div><dt>Bonding curve</dt><dd>${v.graduated ? 'Graduated' : `${(v.curve_eth || 0).toFixed(3)} / ${v.threshold} Ξ`}</dd></div></div><div class="bar ${v.graduated ? 'done' : ''}" style="margin-top:8px"><i style="width:${Math.max(2, v.progress)}%"></i></div></div>
      <dl class="rows"><div><dt>Creator</dt><dd><a class="acc" href="${EXPLORER}/address/${v.creator}" target="_blank" rel="noopener">${short(v.creator)}</a></dd></div><div><dt>Launched</dt><dd>${new Date(v.ts * 1000).toLocaleString()}</dd></div></dl>`}`;
  };

  const tabBody = () => {
    const b = $('#tabBody', el);
    if (!b) return;
    $$tabs();
    const t = state.tab;
    if (t === 'trades') {
      b.innerHTML = v.trades.length ? `<table class="t"><thead><tr><th>Age</th><th>Side</th><th class="r">ETH</th><th class="r">USD</th><th class="r">${esc(v.symbol)}</th><th class="r">Price</th><th>Wallet</th><th></th></tr></thead><tbody>${v.trades.slice(0, 120).map((x) => `<tr><td class="mono dim">${since(x.ts)}</td><td><span class="side ${x.side}">${x.side}</span></td><td class="r mono">${eth(x.eth, 4)}</td><td class="r mono">${ethUsd() ? usd(x.eth * ethUsd()) : '—'}</td><td class="r mono">${num(x.tokens, 0)}</td><td class="r mono dim">${small(x.price)}</td><td class="mono"><a class="${x.wallet === v.creator ? 'acc' : 'dim'}" href="${EXPLORER}/address/${x.wallet}" target="_blank" rel="noopener">${x.wallet === v.creator ? 'DEV' : short(x.wallet)}</a>${hTag(x.wallet)}</td><td><a class="faint" href="${EXPLORER}/tx/${x.tx}" target="_blank" rel="noopener" aria-label="Transaction">${ICON.ext}</a></td></tr>`).join('')}</tbody></table>` : '<div class="empty">No curve trades in the last 24 hours.</div>';
    } else if (t === 'holders') {
      b.innerHTML = `<table class="t"><thead><tr><th>#</th><th>Wallet</th><th class="r">Tokens</th><th class="r">% supply</th><th>Share</th></tr></thead><tbody>${v.top_holders.map((h, i) => `<tr><td class="faint mono">${i + 1}</td><td class="mono"><a href="${EXPLORER}/address/${h.wallet}" target="_blank" rel="noopener">${short(h.wallet)}</a>${hTag(h.wallet)} ${h.creator ? '<span class="tag">Dev</span>' : ''}</td><td class="r mono">${num(h.tokens, 0)}</td><td class="r mono">${h.pct.toFixed(2)}%</td><td style="width:30%"><div class="bar"><i style="width:${Math.min(100, h.pct * 3)}%"></i></div></td></tr>`).join('')}</tbody></table><p class="note" style="padding:8px 12px">From bonding-curve trades over the last 24 hours.</p>`;
    } else if (t === 'traders') {
      b.innerHTML = `<table class="t"><thead><tr><th>Wallet</th><th class="r">Bought</th><th class="r">Sold</th><th class="r">PnL (incl. bag)</th><th class="r">Trades</th></tr></thead><tbody>${v.top_traders.map((p) => `<tr><td class="mono"><a href="${EXPLORER}/address/${p.wallet}" target="_blank" rel="noopener">${short(p.wallet)}</a></td><td class="r mono">${eth(p.bought, 3)}</td><td class="r mono">${eth(p.sold, 3)}</td><td class="r mono ${cls(p.pnl)}">${eth(p.pnl, 3)}</td><td class="r mono">${p.n}</td></tr>`).join('')}</tbody></table>`;
    } else if (t === 'snipers') {
      b.innerHTML = v.snipers.length ? `<table class="t"><thead><tr><th>Wallet</th><th class="r">Spent</th><th class="r">Tokens</th><th class="r">Blocks after launch</th><th class="r">Still holds</th></tr></thead><tbody>${v.snipers.map((s) => `<tr><td class="mono">${short(s.wallet)}</td><td class="r mono">${eth(s.eth, 3)}</td><td class="r mono">${num(s.tokens, 0)}</td><td class="r mono">${s.block_after}</td><td class="r mono">${s.holds.toFixed(2)}%</td></tr>`).join('')}</tbody></table>` : '<div class="empty">No snipers: nobody but the creator bought in the first blocks.</div>';
    } else {
      b.innerHTML = dna ? dnaCard(dna, v.token) : '<div class="empty">Reading the dev\'s record from the chain…</div>';
    }
  };
  const $$tabs = () => el.querySelectorAll('#tabs [data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === state.tab));

  // ---- chart ----
  const LW = await charts();
  const box = $('#chart', el);
  const chart = LW.createChart(box, { ...chartTheme(), autoSize: true });
  let chartUsd = false;
  const cs = chart.addCandlestickSeries({ ...CANDLE, priceFormat: { type: 'custom', minMove: 1e-12, formatter: (p) => (chartUsd ? usd(p) : small(p) + ' Ξ') } });
  const vs = chart.addHistogramSeries({ priceScaleId: 'vol', priceFormat: { type: 'volume' } });
  chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
  const loadChart = async () => {
    let data, isUsd;
    if (v.external || v.graduated) {
      if (!v.pool) { $('#chartNote', el).textContent = 'Pool chart loading…'; return; }
      const j = await api(`/api/pool-candles?pool=${v.pool}&tf=${state.tf}`);
      data = j.candles; isUsd = true; chartUsd = true;
    } else {
      const j = await api(`/api/candles?token=${v.token}&tf=${state.tf}`);
      data = j.candles; isUsd = false; chartUsd = false;
      if (state.unit === 'usd' && j.eth_usd) { chartUsd = true; data = data.map((c) => ({ ...c, open: c.open * j.eth_usd, high: c.high * j.eth_usd, low: c.low * j.eth_usd, close: c.close * j.eth_usd })); }
    }
    const m = state.metric === 'mcap' ? 1e9 : 1;
    cs.setData(data.map((c) => ({ time: c.time, open: c.open * m, high: c.high * m, low: c.low * m, close: c.close * m })));
    vs.setData(data.map((c) => ({ time: c.time, value: c.value || 0, color: c.close >= c.open ? 'rgba(95,211,141,.3)' : 'rgba(255,92,71,.3)' })));
    $('#chartNote', el).textContent = data.length ? `${chartUsd ? 'USD' : 'ETH'} · ${data.length} candles` : 'No trades in this window yet';
    if (data.length > 80) chart.timeScale().fitContent(); else chart.timeScale().applyOptions({ barSpacing: 10, rightOffset: 4 });
  };
  const paintSeg = () => {
    el.querySelectorAll('[data-tf]').forEach((b) => b.classList.toggle('on', b.dataset.tf === state.tf));
    el.querySelectorAll('[data-m]').forEach((b) => b.classList.toggle('on', b.dataset.m === state.metric));
    el.querySelectorAll('[data-u]').forEach((b) => b.classList.toggle('on', b.dataset.u === state.unit));
  };

  el.addEventListener('click', (e) => {
    const t = e.target.closest('button, tr[data-go]');
    if (!t) return;
    if (t.dataset.go) return go(t.dataset.go);
    if (t.dataset.tf) { state.tf = t.dataset.tf; paintSeg(); loadChart(); chart.timeScale().fitContent(); }
    if (t.dataset.m) { state.metric = t.dataset.m; store.set('metric', state.metric); paintSeg(); loadChart(); }
    if (t.dataset.u) { state.unit = t.dataset.u; store.set('unit', state.unit); paintSeg(); loadChart(); }
    if (t.dataset.tab) { state.tab = t.dataset.tab; tabBody(); if (!t.closest('#tabs')) $('#tabs', el)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    if (t.dataset.side) { state.side = t.dataset.side; state.bag = undefined; tradeBox(); }
    if (t.dataset.p) { $('#amt', el).value = t.dataset.p; estimate(); }
    if (t.dataset.copy) copy(t.dataset.copy);
    if (t.hasAttribute('data-trade')) trade(t);
    if (t.hasAttribute('data-share')) share(v.token);
  });
  el.addEventListener('input', (e) => { if (e.target.id === 'amt') estimate(); });

  head(); tradeBox(); safety(); about(); tabBody(); paintSeg();
  loadDna();
  try { const seen = store.get('seenTokens', {}); seen[addr] = Date.now(); for (const [k, t] of Object.entries(seen)) if (Date.now() - t > 2 * 86400e3) delete seen[k]; store.set('seenTokens', seen); } catch { /* ignore */ }
  await loadChart().catch(() => {});

  const stopData = every(5000, async () => {
    const n = await api('/api/token/' + addr);
    v = n; head(); safety(); if (state.tab === 'trades' || state.tab === 'holders') tabBody();
  });
  const stopChart = every(15000, () => loadChart());
  return () => { stopData(); stopChart(); chart.remove(); };
}
