// Ask AI: chat about any Pons token or the market, grounded in live chain data (OpenRouter on the server).
import { esc, api, ICON, store, OFFICIAL, OFFICIAL_SYMBOL, HOLDERS } from './util.js';
import { holderToken, holderStatus, fees } from './holder.js';

const SUGS = ['What is pumping right now?', 'Which tokens are about to graduate?', 'Is the newest launch safe?', 'Explain the Koryfi score'];

// Small, safe markdown: escape first, then bold, inline code, bullet lists, paragraphs and token links.
function md(text) {
  const inline = (s) => esc(s)
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/(0x[0-9a-fA-F]{40})/g, '<a class="acc" href="/token/$1" data-link>$1</a>');
  const out = [];
  let list = null;
  for (const raw of String(text).split('\n')) {
    const line = raw.trimEnd();
    const li = line.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (li) { if (!list) { list = []; } list.push(`<li>${inline(li[1])}</li>`); continue; }
    if (list) { out.push(`<ul>${list.join('')}</ul>`); list = null; }
    const h = line.match(/^#{1,4}\s+(.*)$/);
    if (h) out.push(`<p><b>${inline(h[1])}</b></p>`);
    else if (line.trim()) out.push(`<p>${inline(line)}</p>`);
  }
  if (list) out.push(`<ul>${list.join('')}</ul>`);
  return out.join('');
}

export function render(el) {
  const token = new URLSearchParams(location.search).get('token');
  // history: [{role:'user'|'assistant', content}] (older builds saved [who, text] pairs)
  const hist = store.get('chat', []).slice(-30).map((m) => (Array.isArray(m) ? { role: m[0] === 'me' ? 'user' : 'assistant', content: m[1] } : m));
  el.innerHTML = `<div class="ask"><div><h1 style="margin:0;font-size:30px;display:flex;gap:10px;align-items:center">Ask Koryfi</h1><p class="dim" style="margin:6px 0 0">Answers come from live Robinhood Chain data: launches, trades, holders and creators. Not financial advice. <span class="pill" id="aiState" style="margin-left:4px">…</span></p></div>
    <div class="sugs">${SUGS.map((s) => `<button class="chip" type="button" data-s="${esc(s)}">${esc(s)}</button>`).join('')}<button class="chip" type="button" data-clear ${hist.length ? '' : 'hidden'}>Clear chat</button></div>
    <div class="msgs" id="msgs"></div>
    <form class="composer" id="f"><textarea id="askq" rows="1" placeholder="Ask about a ticker, or paste a contract address…" aria-label="Question"></textarea><button class="btn brand" type="submit" id="send">Ask</button></form></div>`;
  const box = el.querySelector('#msgs');
  const save = () => { store.set('chat', hist.slice(-30)); el.querySelector('[data-clear]').hidden = !hist.length; };
  const bubble = (role, content) => {
    box.insertAdjacentHTML('beforeend', role === 'user' ? `<div class="msg me">${esc(content)}</div>` : `<div class="msg ai"><div class="who">${ICON.ai} Koryfi</div><div class="md">${md(content)}</div></div>`);
    const b = box.lastElementChild;
    b.scrollIntoView({ behavior: 'smooth', block: 'end' });
    return b;
  };
  hist.forEach((m) => bubble(m.role, m.content));
  Promise.all([api('/api/health'), holderStatus(), fees()]).then(([h, me, f]) => {
    const pill = el.querySelector('#aiState');
    if (!h.ai) { pill.textContent = 'Quick-read mode'; return; }
    if (me && me.holder) { pill.innerHTML = `Holder · unlimited · ${esc(f.ai?.holder_model || 'pro')}`; pill.classList.add('up'); return; }
    pill.innerHTML = `${esc(h.ai_model)} · ${f.ai?.daily_free ?? 40}/day${HOLDERS ? ` · <a class="acc" href="/holders" data-link>Holder access with $${esc(OFFICIAL_SYMBOL)}</a>` : ''}`;
  }).catch(() => { el.querySelector('#aiState')?.remove(); });

  let busy = false;
  const ask = async (q) => {
    q = q.trim();
    if (!q || busy) return;
    busy = true; el.querySelector('#send').disabled = true;
    const history = hist.slice(-8);
    hist.push({ role: 'user', content: q }); save();
    bubble('user', q);
    const b = bubble('assistant', '');
    const body = b.querySelector('.md');
    body.innerHTML = '<span class="skel" style="display:inline-block;width:180px;height:12px"></span>';
    let text = '', note = '';
    try {
      const r = await fetch('/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ q, token, history, stream: true, holder: holderToken() }) });
      if (!r.ok || !r.body) throw new Error(`HTTP ${r.status}`);
      const reader = r.body.getReader(), dec = new TextDecoder();
      let buf = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf('\n\n')) >= 0) {
          const chunk = buf.slice(0, i); buf = buf.slice(i + 2);
          const line = chunk.split('\n').find((l) => l.startsWith('data:'));
          if (!line) continue;
          const ev = JSON.parse(line.slice(5));
          if (ev.error) throw new Error(ev.error);
          if (ev.t) { text += ev.t; body.innerHTML = md(text); b.scrollIntoView({ block: 'end' }); }
          if (ev.done) note = ev.note || '';
        }
      }
      if (!text) throw new Error('No answer');
      if (note) b.insertAdjacentHTML('beforeend', `<p class="note" style="margin-top:8px">${esc(note)}</p>`);
      hist.push({ role: 'assistant', content: text }); save();
    } catch (e) {
      body.innerHTML = md(text || `I could not reach the data right now (${e.message}). Try again in a moment.`);
    } finally { busy = false; el.querySelector('#send').disabled = false; }
  };
  el.querySelector('#f').addEventListener('submit', (e) => { e.preventDefault(); const t = el.querySelector('#askq'); const q = t.value; t.value = ''; ask(q); });
  el.querySelector('#askq').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); el.querySelector('#f').requestSubmit(); } });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b?.dataset.s) ask(b.dataset.s);
    if (b?.hasAttribute('data-clear')) { hist.length = 0; save(); box.innerHTML = ''; }
  });
  if (token && !hist.some((m) => m.content.includes(token))) ask(`Give me a full read on ${token}`);
  return null;
}
