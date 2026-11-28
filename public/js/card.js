// Share card: a 1200x675 picture of a token's safety read and Dev DNA, drawn in the browser,
// ready to download, copy into an X post, or share with the token link.
import { api, esc, toast, short } from './util.js';

const W = 1200, H = 675;
const C = { bg: '#0b0a07', panel: '#12110d', line: '#25231c', text: '#f2efe4', dim: '#a9a491', faint: '#6f6b5c', accent: '#e8b900', accent2: '#f0c419', up: '#5fd38d', down: '#ff5c47', warn: '#f5a524' };
const BAND = { strong: [C.up, 'Strong'], fair: [C.warn, 'Fair'], weak: [C.down, 'Weak'] };
const VERDICT = { dumper: [C.down, 'Dumper'], mixed: [C.warn, 'Mixed record'], builder: [C.up, 'Builder'], clean: [C.up, 'Clean record'], first: [C.warn, 'First launch'], unknown: [C.faint, 'No launches'] };

const loadImg = (src) => new Promise((res) => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
const money = (v) => (v == null || !isFinite(v) ? '—' : v >= 1e6 ? '$' + (v / 1e6).toFixed(2) + 'M' : v >= 1e3 ? '$' + (v / 1e3).toFixed(1) + 'K' : '$' + v.toFixed(0));
function rr(x, ctx, a, b, w, h, r) { ctx.beginPath(); ctx.roundRect(a, b, w, h, r); x && ctx[x](); }
function fit(ctx, text, max) { let t = text; while (ctx.measureText(t).width > max && t.length > 2) t = t.slice(0, -2) + '…'; return t; }

async function draw(v, d) {
  await Promise.all(['400 20px Inter', '500 20px Inter', '600 20px Inter', '400 20px Anton', '400 20px "Geist Mono"', '500 20px "Geist Mono"'].map((f) => document.fonts.load(f).catch(() => {})));
  const src = v.image ? (v.image.startsWith('ipfs://') || v.image.startsWith('https://') ? '/img/' + encodeURIComponent(v.image) : v.image) : null;
  const [logo, mark] = await Promise.all([loadImg(src), loadImg('/brand/koryfi-logo.svg')]);
  const cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H * 2;
  const ctx = cv.getContext('2d'); ctx.scale(2, 2);

  // background: warm black, gold glow, faint grid
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  let g = ctx.createRadialGradient(140, 60, 0, 140, 60, 620); g.addColorStop(0, 'rgba(232,185,0,0.20)'); g.addColorStop(1, 'rgba(232,185,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const risky = d?.verdict === 'dumper' || v.band === 'weak';
  g = ctx.createRadialGradient(W - 80, H + 40, 0, W - 80, H + 40, 560); g.addColorStop(0, risky ? 'rgba(255,92,71,0.16)' : 'rgba(95,211,141,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,0.03)'; ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y + 0.5); ctx.lineTo(W, y + 0.5); ctx.stroke(); }

  // header
  if (mark) ctx.drawImage(mark, 56, 44, 30, 30);
  ctx.fillStyle = C.text; ctx.font = '500 21px Inter'; ctx.textBaseline = 'middle'; ctx.fillText('Koryfi', 96, 60);
  ctx.textAlign = 'right'; ctx.fillStyle = C.faint; ctx.font = '400 15px "Geist Mono"';
  ctx.fillText(new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC · Robinhood Chain', W - 56, 60); ctx.textAlign = 'left';

  // token
  const ty = 150;
  ctx.save(); rr('clip', ctx, 56, ty - 44, 88, 88, 44);
  if (logo) ctx.drawImage(logo, 56, ty - 44, 88, 88); else { ctx.fillStyle = '#262626'; ctx.fillRect(56, ty - 44, 88, 88); ctx.fillStyle = C.dim; ctx.font = '600 32px Inter'; ctx.textAlign = 'center'; ctx.fillText((v.symbol || '?').slice(0, 2).toUpperCase(), 100, ty); ctx.textAlign = 'left'; }
  ctx.restore();
  ctx.fillStyle = C.text; ctx.font = '400 56px Anton'; ctx.fillText(fit(ctx, '$' + (v.symbol || '???'), 560), 166, ty - 12);
  ctx.fillStyle = C.dim; ctx.font = '400 19px Inter';
  ctx.fillText(fit(ctx, `${v.name || ''}  ·  ${short(v.token)}  ·  ${v.graduated ? 'In pool' : `Bonding ${v.progress}%`}`, 560), 168, ty + 34);

  // score ring
  const [bc, bl] = BAND[v.band] || BAND.fair;
  const cx = W - 142, cy = ty + 18;
  ctx.lineWidth = 12; ctx.strokeStyle = '#262626'; ctx.beginPath(); ctx.arc(cx, cy, 70, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = bc; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(cx, cy, 70, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (v.score / 100)); ctx.stroke(); ctx.lineCap = 'butt';
  ctx.textAlign = 'center'; ctx.fillStyle = C.text; ctx.font = '500 48px "Geist Mono"'; ctx.fillText(String(v.score), cx, cy - 6);
  ctx.fillStyle = bc; ctx.font = '600 13px Inter'; ctx.fillText(bl.toUpperCase(), cx, cy + 30); ctx.textAlign = 'left';

  // Dev DNA box
  const by = 262;
  const [vc, vl] = VERDICT[d?.verdict] || VERDICT.unknown;
  ctx.fillStyle = C.panel; rr('fill', ctx, 56, by, 520, 186, 16); ctx.strokeStyle = C.line; ctx.lineWidth = 1; rr('stroke', ctx, 56.5, by + 0.5, 519, 185, 16);
  ctx.fillStyle = C.faint; ctx.font = '500 14px Inter'; ctx.fillText('DEV DNA', 80, by + 32);
  ctx.fillStyle = vc; rr('fill', ctx, 80, by + 54, 10, 10, 3);
  ctx.fillStyle = vc; ctx.font = '600 30px Inter'; ctx.fillText(vl, 102, by + 60);
  ctx.fillStyle = C.dim; ctx.font = '400 17px Inter';
  const line1 = d ? (d.launches ? `${d.launches} launch${d.launches > 1 ? 'es' : ''} · ${d.graduated} graduated · ${d.dumped} dumped · ${d.dead} dead` : 'No launches on record') : 'Dev record unavailable';
  ctx.fillText(fit(ctx, line1, 470), 80, by + 104);
  const f = d?.funding;
  const kind = { exchange: 'an exchange', bridge: 'a bridge', dev: 'another Pons dev', contract: 'a contract', wallet: 'a regular wallet' };
  ctx.fillText(fit(ctx, f?.found ? `First ETH from ${kind[f.kind] || 'a wallet'}` : 'Funding source: not found', 470), 80, by + 134);
  ctx.fillText(fit(ctx, `Creator holds ${v.dev_pct ?? 0}%${v.dev_sold > 0 ? ' · has sold' : ' · has not sold'}`, 470), 80, by + 164);

  // stats grid
  const stats = [['Market cap', money(v.mcap_usd)], ['Holders', String(v.holders ?? '—')], ['Top 10 hold', (v.top10_pct ?? '—') + '%'], ['Snipers', (v.snipe_pct ?? 0) + '%'], ['Buyers', String(v.buyers ?? '—')], ['Burned', (v.burned_pct ?? 0) + '%']];
  stats.forEach(([k, val], i) => {
    const x = 600 + (i % 3) * 184, y = by + Math.floor(i / 3) * 96;
    ctx.fillStyle = C.panel; rr('fill', ctx, x, y, 172, 86, 14); ctx.strokeStyle = C.line; rr('stroke', ctx, x + 0.5, y + 0.5, 171, 85, 14);
    ctx.fillStyle = C.faint; ctx.font = '400 14px Inter'; ctx.fillText(k, x + 18, y + 28);
    const bad = (k === 'Top 10 hold' && v.top10_pct > 55) || (k === 'Snipers' && v.snipe_pct > 15);
    ctx.fillStyle = bad ? C.down : C.text; ctx.font = '500 26px "Geist Mono"'; ctx.fillText(val, x + 18, y + 60);
  });

  // flags
  const FL = { dev_sold: 'Creator sold', dev_heavy: 'Creator holds a lot', snipers: 'Heavy sniping', top10_heavy: 'Concentrated', few_buyers: 'Few buyers', serial_dumper: 'Dev dumped before' };
  const pills = (v.flags || []).map((x) => [C.down, FL[x]]).filter((p) => p[1]);
  if (!pills.length) pills.push([C.up, 'No red flags found']);
  if (v.buyers >= 25) pills.push([C.up, `${v.buyers} real buyers`]);
  let px = 56;
  ctx.font = '500 16px Inter';
  for (const [c, t] of pills.slice(0, 4)) {
    const w = ctx.measureText(t).width + 40;
    if (px + w > W - 56) break;
    ctx.fillStyle = c === C.down ? 'rgba(255,92,71,0.13)' : 'rgba(95,211,141,0.13)'; rr('fill', ctx, px, 478, w, 38, 10);
    ctx.fillStyle = c; rr('fill', ctx, px + 14, 493, 8, 8, 2);
    ctx.fillText(t, px + 30, 498); px += w + 10;
  }

  // footer
  ctx.strokeStyle = C.line; ctx.beginPath(); ctx.moveTo(56, 560.5); ctx.lineTo(W - 56, 560.5); ctx.stroke();
  ctx.fillStyle = C.accent2; ctx.font = '500 20px "Geist Mono"'; ctx.fillText('koryfi.xyz/token/' + short(v.token), 56, 604);
  ctx.textAlign = 'right'; ctx.fillStyle = C.faint; ctx.font = '400 16px Inter';
  ctx.fillText('Read straight from the chain. Not financial advice.', W - 56, 604); ctx.textAlign = 'left';
  return cv;
}

const blobOf = (cv) => new Promise((r) => cv.toBlob(r, 'image/png'));

export async function share(addr) {
  document.querySelector('.share-modal')?.remove();
  const m = document.createElement('div');
  m.className = 'share-modal';
  m.innerHTML = '<div class="sm-box"><div class="sm-head"><b>Share card</b><button type="button" class="sm-x" aria-label="Close">×</button></div><div class="sm-img"><div class="empty">Drawing the card…</div></div><div class="sm-act"></div></div>';
  document.body.appendChild(m);
  const close = () => m.remove();
  m.addEventListener('click', (e) => { if (e.target === m || e.target.closest('.sm-x')) close(); });
  addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { close(); removeEventListener('keydown', esc); } });
  try {
    const st = await api('/api/stats').catch(() => ({}));
    if (st.status && st.status !== 'live' && !String(st.status).startsWith('live')) throw new Error('Koryfi is still syncing after an update. Try again in a minute.');
    const [v, d] = await Promise.all([api('/api/token/' + addr), api('/api/dna?addr=' + addr).catch(() => null)]);
    if (!v.symbol || v.symbol === '???') throw new Error('Token data is still loading. Try again in a minute.');
    const cv = await draw(v, d);
    const url = cv.toDataURL('image/png');
    const name = `koryfi-${(v.symbol || 'token').toLowerCase().replace(/[^a-z0-9]+/g, '')}.png`;
    m.querySelector('.sm-img').innerHTML = `<img src="${url}" alt="Share card for ${esc(v.symbol)}">`;
    const [vl] = (VERDICT[d?.verdict] || VERDICT.unknown).slice(1);
    const text = `$${v.symbol} on Koryfi: score ${v.score}/100, Dev DNA "${vl}"${d?.launches ? ` (${d.launches} launches, ${d.dumped} dumped)` : ''}.\n\nCheck any Pons token before you buy 👇`;
    const link = `https://koryfi.xyz/token/${v.token}`;
    m.querySelector('.sm-act').innerHTML = `<button class="btn" type="button" data-a="dl">Download</button><button class="btn" type="button" data-a="copy">Copy image</button><a class="btn pri" target="_blank" rel="noopener" href="https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(link)}">Post on X</a><p class="note">Download or copy the card, then attach it to your post.</p>`;
    m.querySelector('.sm-act').addEventListener('click', async (e) => {
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'dl') { const l = document.createElement('a'); l.href = url; l.download = name; l.click(); }
      if (a === 'copy') {
        try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobOf(cv) })]); toast('Card copied. Paste it into your post'); }
        catch { toast('Copy is not supported here. Use Download'); }
      }
    });
  } catch (e) {
    m.querySelector('.sm-img').innerHTML = `<div class="empty">${esc(e.message || 'Could not draw the card')}</div>`;
  }
}
export { draw };
