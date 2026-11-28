// Dev DNA: who launched a token, how their past launches ended, where their money came from,
// and every buy and sell the dev made. Plus a live feed of dev sells across Pons.
import { $, esc, api, img, usd, eth, since, short, ICON, go, store, toast, EXPLORER } from './util.js';
import { share } from './card.js';

const VERDICT = {
  dumper: ['bad', 'Dumper', 'This dev sold out of half or more of their launches.'],
  mixed: ['mid', 'Mixed record', 'This dev has sold out of at least one launch.'],
  builder: ['ok', 'Builder', 'Has graduated tokens and never sold out of a launch.'],
  clean: ['ok', 'Clean record', 'No launch where this dev sold out.'],
  first: ['mid', 'First launch', 'No earlier launches on record. Nothing to judge yet.'],
  unknown: ['mid', 'No launches', 'This wallet has not launched a Pons token in the window we read.'],
};
const OUT = { graduated: ['up', 'Graduated'], dumped: ['down', 'Dev dumped'], dead: ['faint', 'Dead'], live: ['acc', 'Live'] };
const KIND = { exchange: 'Exchange', bridge: 'Bridge', dev: 'Pons dev', contract: 'Contract', wallet: 'Wallet' };
const dur = (s) => (s == null ? '—' : s < 60 ? `${Math.round(s)}s` : s < 3600 ? `${Math.round(s / 60)}m` : s < 86400 ? `${Math.round(s / 3600)}h` : `${Math.round(s / 86400)}d`);

export const verdictLine = (d) => {
  const [k, t] = VERDICT[d.verdict] || VERDICT.unknown;
  const stat = d.launches ? `${d.launches} launch${d.launches > 1 ? 'es' : ''} · ${d.graduated} graduated · ${d.dumped} dumped` : '';
  return [k, `Dev DNA: ${t}`, stat];
};

// The full card, used on /dna and in the token page's Creator tab
export function dnaCard(d, focus) {
  const [k, title, desc] = VERDICT[d.verdict] || VERDICT.unknown;
  const f = d.funding;
  const here = focus && d.tokens.find((x) => x.token === focus);
  const fund = !f ? '<span class="faint">Checking the explorer…</span>'
    : !f.found ? '<span class="faint">Explorer did not answer. Try again later.</span>'
      : `<span class="dna-kind ${f.kind}">${KIND[f.kind] || 'Wallet'}</span> ${eth(f.value_eth, 3)} from <a class="acc mono" href="${EXPLORER}/address/${f.from}" target="_blank" rel="noopener">${short(f.from)}</a>${f.ts ? ` <span class="faint">${since(f.ts)} ago</span>` : ''}<div class="faint" style="margin-top:4px">${esc(f.label)}</div>`;
  return `<div class="dna">
    <div class="dna-top"><div class="flag ${k}"><i></i><div><b>${title}</b><div class="faint">${desc}</div></div></div>
      <div class="dna-stats">
        <div><small>Launches</small><b>${d.launches}</b></div><div><small>Graduated</small><b class="up">${d.graduated || 0}</b></div>
        <div><small>Dev dumped</small><b class="${d.dumped ? 'down' : ''}">${d.dumped || 0}</b></div><div><small>Dead</small><b>${d.dead || 0}</b></div>
        <div><small>Dev profit</small><b class="${d.dev_pnl_eth > 0 ? 'down' : ''}">${d.launches ? eth(d.dev_pnl_eth, 3) : '—'}</b></div>
        <div><small>Sold within 10 min</small><b class="${d.fast_sells ? 'down' : ''}">${d.fast_sells || 0}</b></div></div></div>
    <div class="dna-row"><small>Dev wallet</small><div><a class="acc mono" href="${EXPLORER}/address/${d.creator}" target="_blank" rel="noopener">${short(d.creator)} ${ICON.ext}</a> <a class="faint" href="/dna/${d.creator}" data-link>Full DNA</a>${focus ? ` <button class="chip" type="button" data-share="${focus}" style="margin-left:8px">Share card</button>` : ''}</div></div>
    <div class="dna-row"><small>First money in</small><div>${fund}</div></div>
    ${d.tokens.length ? `<table class="t"><thead><tr><th>Launch</th><th>Age</th><th>How it ended</th><th class="r">Dev in</th><th class="r">Dev out</th><th class="r hm">First sell</th><th class="r hm">Holds now</th></tr></thead><tbody>
      ${d.tokens.map((x) => `<tr class="row" data-go="/token/${x.token}"><td><div class="tok">${img(x.image, x.symbol, 'sm')}<b>${esc(x.symbol)}</b>${x.token === focus ? ' <span class="tag">this one</span>' : ''}</div></td><td class="dim mono">${since(x.ts)}</td><td><span class="${OUT[x.outcome][0]}">${OUT[x.outcome][1]}</span></td><td class="r mono">${eth(x.dev_bought_eth, 3)}</td><td class="r mono ${x.dev_sold_eth ? 'down' : ''}">${eth(x.dev_sold_eth, 3)}</td><td class="r mono hm">${x.sold_after_s == null ? '<span class="faint">never</span>' : 'after ' + dur(x.sold_after_s)}</td><td class="r mono hm">${x.holds_pct == null ? '—' : x.holds_pct + '%'}</td></tr>`).join('')}
    </tbody></table>` : ''}
    ${here ? `<div class="ph" style="border-top:1px solid var(--line)"><b>Every dev trade on ${esc(here.symbol)}</b><span class="sp"></span><span class="faint" style="font-size:12px">Claimed a buyback? It shows up here as a dev buy, or it did not happen.</span></div>
      ${here.trades.length ? `<table class="t"><tbody>${here.trades.map((x) => `<tr><td class="mono dim">${since(x.ts)} ago</td><td><span class="side ${x.side}">dev ${x.side}</span></td><td class="r mono">${eth(x.eth, 4)}</td><td class="r mono">${Math.round(x.tokens).toLocaleString('en-US')}</td><td><a class="faint" href="${EXPLORER}/tx/${x.tx}" target="_blank" rel="noopener" aria-label="Transaction">${ICON.ext}</a></td></tr>`).join('')}</tbody></table>` : '<div class="empty">The dev has not traded this token on the curve.</div>'}` : ''}
    <p class="note" style="padding:10px 14px">Read from the chain: Pons launches of the last ${d.window_days || 3} days, every curve buy and sell by the dev wallet, and its balance now. "Dev dumped" means the dev sold half or more of what they bought, or sold and holds almost nothing.</p>
  </div>`;
}

const sellRow = (x) => `<tr class="row" data-go="/token/${x.token}"><td class="mono dim" data-ts="${x.ts}">${since(x.ts)}</td><td><div class="tok">${img(x.image, x.symbol, 'sm')}<b>${esc(x.symbol || '?')}</b></div></td><td class="r mono down">${eth(x.eth, 3)}</td><td class="r mono hm">${usd(x.usd)}</td><td class="r mono">${x.sold_pct != null ? x.sold_pct + '% of bag' : '—'}</td><td class="r mono hm">${usd(x.mcap_usd)}</td><td><a class="faint" href="/dna/${x.token}" data-link onclick="event.stopPropagation()">DNA</a></td></tr>`;

export async function render(el, [arg]) {
  const alerts = store.get('devAlerts', false);
  el.innerHTML = `<div class="page"><h1>Dev DNA</h1><p class="lead">Before you buy, check who launched it. Every past launch of the dev and how it ended, where their first ETH came from, and every buy and sell they made. Live alerts the moment a dev sells.</p>
    <form id="f" style="display:flex;gap:8px;max-width:720px;margin-bottom:16px"><label class="field" style="flex:1;height:44px">${ICON.search}<input id="a" placeholder="Paste a token or dev wallet (0x…)" spellcheck="false" aria-label="Token or wallet address" value="${esc(arg || '')}"></label><button class="btn pri" type="submit">Read DNA</button></form>
    <section class="panel" id="out" ${arg ? '' : 'hidden'}></section>
    <section class="panel" style="margin-top:12px"><div class="ph"><span class="live" style="color:var(--down);display:inline-flex;align-items:center;gap:6px"><span class="dot" style="background:var(--down)"></span>Dev sells</span><span class="faint" style="font-size:12px">Creators selling their own launch, live</span><span class="sp"></span>
      <button class="chip ${alerts ? 'on' : ''}" type="button" id="al">${alerts ? 'Alerts on' : 'Alert me'}</button></div>
      <div id="sells"><div class="empty">Loading…</div></div></section></div>`;
  const out = $('#out', el);
  const show = async (a) => {
    out.hidden = false;
    out.innerHTML = '<div class="empty">Reading the chain… this can take a few seconds the first time.</div>';
    try {
      let d = await api('/api/dna?addr=' + a);
      out.innerHTML = dnaCard(d, d.focus);
      if (!d.funding) { d = await api('/api/dna?addr=' + a); out.innerHTML = dnaCard(d, d.focus); }
    } catch (e) { out.innerHTML = `<div class="empty">${esc(e.message || 'Could not read this address')}</div>`; }
  };
  $('#f', el).addEventListener('submit', (e) => {
    e.preventDefault();
    const a = $('#a', el).value.trim().toLowerCase();
    if (!/^0x[0-9a-f]{40}$/.test(a)) { toast('Paste a 0x address'); return; }
    history.pushState({}, '', '/dna/' + a); show(a);
  });
  $('#al', el).addEventListener('click', async (e) => {
    const on = !store.get('devAlerts', false);
    if (on && 'Notification' in window && Notification.permission === 'default') { try { await Notification.requestPermission(); } catch { /* toasts still work */ } }
    store.set('devAlerts', on);
    e.currentTarget.classList.toggle('on', on); e.currentTarget.textContent = on ? 'Alerts on' : 'Alert me';
    toast(on ? 'You will be alerted when a dev sells a token you opened' : 'Dev sell alerts off');
  });
  el.addEventListener('click', (e) => { const sb = e.target.closest('[data-share]'); if (sb) { share(sb.dataset.share); return; } const r = e.target.closest('[data-go]'); if (r && !e.target.closest('a')) go(r.dataset.go); });
  const paintSells = async () => {
    try {
      const { rows } = await api('/api/devsells?limit=60');
      $('#sells', el).innerHTML = rows.length ? `<table class="t"><thead><tr><th>Age</th><th>Token</th><th class="r">Dev sold</th><th class="r hm">USD</th><th class="r">Share</th><th class="r hm">Market cap</th><th></th></tr></thead><tbody>${rows.map(sellRow).join('')}</tbody></table>` : '<div class="empty">No dev sells in the last 24 hours.</div>';
    } catch { /* keep the last list */ }
  };
  if (arg) show(arg.toLowerCase());
  paintSells();
  const t = setInterval(paintSells, 15000);
  return () => clearInterval(t);
}
