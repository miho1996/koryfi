// Alerts bell: polls /api/alerts, shows a panel, toasts and (when allowed) browser notifications.
// Holders get alerts as they land; everyone else 5 minutes later.
import { esc, store, toast, img, ICON, HOLDERS, OFFICIAL_SYMBOL, go } from './util.js';
import { holderToken } from './holder.js';

const TYPES = [
  ['dev_sell', 'Dev sells'],
  ['graduated', 'Graduations'],
  ['near', 'Almost bonded (80%+)'],
  ['whale', 'Whale buys'],
  ['wallet', 'Tracked wallets'],
  ['smart', 'Top-trader buys · Pro'],
];
const ICO = { dev_sell: '▼', graduated: '◆', near: '▲', whale: '●', wallet: '◎', smart: '✦' };

let items = [], seen = new Set(), last = 0, unread = 0, delayed = true, delayS = 300, started = false, timer = 0;
const on = () => store.get('alertTypes', Object.fromEntries(TYPES.map(([k]) => [k, true])));
const ago = (ms) => { const s = Math.max(0, Math.round((Date.now() - ms) / 1000)); return s < 60 ? s + 's' : s < 3600 ? Math.round(s / 60) + 'm' : Math.round(s / 3600) + 'h'; };

function paintBell() {
  const b = document.getElementById('bell'); if (!b) return;
  b.querySelector('i').textContent = unread > 9 ? '9+' : unread || '';
  b.classList.toggle('has', unread > 0);
}

function notify(a) {
  if (!('Notification' in window) || Notification.permission !== 'granted' || !document.hidden) return;
  try { const n = new Notification('Koryfi · ' + a.text, { body: a.symbol ? '$' + a.symbol : '', icon: '/favicon.svg', tag: String(a.id) }); n.onclick = () => { focus(); if (a.token) go('/token/' + a.token); }; } catch { /* some browsers need a service worker */ }
}

async function poll(first = false) {
  const tok = holderToken();
  const w = store.get('tracked', []).join(',');
  try {
    const r = await fetch(`/api/alerts?since=${first ? 0 : last}${w ? '&w=' + w : ''}`, { headers: tok ? { 'x-holder': tok } : {} });
    const j = await r.json();
    delayed = j.delayed; delayS = j.delay_s;
    const types = on();
    const fresh = (j.alerts || []).filter((a) => !seen.has(String(a.id)));
    fresh.forEach((a) => seen.add(String(a.id)));
    for (const a of j.alerts || []) if (typeof a.id === 'number') last = Math.max(last, a.id);
    const shown = fresh.filter((a) => types[a.type] !== false);
    if (shown.length) {
      items = [...shown, ...items].sort((a, b) => b.at - a.at).slice(0, 80);
      if (!first) {
        unread += shown.length;
        const top = shown[0];
        toast(`${ICO[top.type] || '•'} ${esc(top.text)}${shown.length > 1 ? ` · +${shown.length - 1} more` : ''}`, { html: true, ms: 5000 });
        shown.slice(0, 3).forEach(notify);
      }
      paintBell(); paintPanel();
    }
  } catch { /* try again next tick */ }
}

function paintPanel() {
  const p = document.getElementById('alertPanel'); if (!p) return;
  const types = on();
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';
  p.innerHTML = `
    <div class="ah"><b>Alerts</b>${delayed
      ? `<a class="adelay" href="/holders" data-link>${delayS / 60} min delay · hold $${esc(OFFICIAL_SYMBOL)} for instant</a>`
      : '<span class="ainst">● Instant</span>'}</div>
    <div class="alist">${items.length ? items.map((a) => `<a class="ai ${a.type}" href="/token/${a.token}" data-link>
      <span class="aic">${ICO[a.type] || '•'}</span>${a.image ? img(a.image, a.symbol, 'sm') : ''}<span class="at">${esc(a.text)}</span><span class="aa">${ago(a.at)}</span></a>`).join('')
      : '<div class="empty" style="padding:18px">No alerts yet. They appear here as the chain moves.</div>'}</div>
    <details class="aset"><summary>Settings</summary>
      ${TYPES.map(([k, l]) => `<label><input type="checkbox" data-t="${k}" ${types[k] !== false ? 'checked' : ''}> ${l}</label>`).join('')}
      ${perm === 'default' ? '<button class="btn" type="button" data-perm>Turn on browser notifications</button>' : perm === 'granted' ? '<p class="note">Browser notifications are on while Koryfi is open in a tab.</p>' : perm === 'denied' ? '<p class="note">Browser notifications are blocked for this site in your browser settings.</p>' : ''}
      <p class="note">Tracked wallets come from the <a class="acc" href="/tracker" data-link>Tracker</a>.</p>
    </details>`;
}

function open(btn) {
  let p = document.getElementById('alertPanel');
  if (p) { p.remove(); return; }
  p = document.createElement('div');
  p.id = 'alertPanel'; p.className = 'apanel';
  document.body.appendChild(p);
  const r = btn.getBoundingClientRect();
  p.style.top = r.bottom + 8 + 'px';
  p.style.right = Math.max(10, innerWidth - r.right) + 'px';
  unread = 0; paintBell(); paintPanel();
  p.addEventListener('change', (e) => {
    const k = e.target.dataset?.t; if (!k) return;
    const t = on(); t[k] = e.target.checked; store.set('alertTypes', t);
  });
  p.addEventListener('click', async (e) => {
    if (e.target.closest('[data-perm]')) { await Notification.requestPermission(); paintPanel(); return; }
    if (e.target.closest('a.ai, a.adelay, a.acc')) p.remove();
  });
  setTimeout(() => addEventListener('pointerdown', function off(e) { if (!p.contains(e.target) && !btn.contains(e.target)) { p.remove(); removeEventListener('pointerdown', off); } }), 0);
}

export const bellHtml = () => `<button class="btn ghost bell" id="bell" type="button" aria-label="Alerts">${ICON.bell}<i></i></button>`;
export function bindBell() {
  const b = document.getElementById('bell'); if (!b) return;
  b.addEventListener('click', () => open(b));
  paintBell();
  if (!started) {
    started = true;
    poll(true);
    timer = setInterval(() => poll(), 10000);
    addEventListener('holder', () => { last = 0; poll(); });
  }
}
export const alertsOn = () => HOLDERS;
void timer;
