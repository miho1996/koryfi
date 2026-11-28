// Lighter on Robinhood Chain: markets over REST, live stats / order books / trades over one WebSocket.
export const REST = 'https://api.rh.lighter.xyz/api/v1';
const WSS = 'wss://api.rh.lighter.xyz/stream';

let markets = null;
export async function loadMarkets() {
  if (markets) return markets;
  const j = await fetch(`${REST}/orderBookDetails`).then((r) => r.json());
  markets = (j.order_book_details || []).filter((m) => m.market_type === 'perp' && m.status === 'active').map((m) => ({
    id: m.market_id, sym: m.symbol, pd: m.supported_price_decimals ?? m.price_decimals ?? 2, sd: m.supported_size_decimals ?? m.size_decimals ?? 4,
    minBase: Number(m.min_base_amount) || 0, maxLev: m.min_initial_margin_fraction ? Math.round(10000 / m.min_initial_margin_fraction) : (m.default_initial_margin_fraction ? Math.round(10000 / m.default_initial_margin_fraction) : 20),
    last: Number(m.last_trade_price) || null, chg: Number(m.daily_price_change) || 0, vol: Number(m.daily_quote_token_volume) || 0, oi: (Number(m.open_interest) || 0) * (Number(m.last_trade_price) || 0), // REST gives OI in coins
    mark: null, index: null, fund: null, fts: null, high: Number(m.daily_price_high) || null, low: Number(m.daily_price_low) || null,
  })).sort((a, b) => b.vol - a.vol);
  return markets;
}
export const bySym = (s) => markets?.find((m) => m.sym.toUpperCase() === String(s).toUpperCase());

// One shared socket with channel listeners and automatic reconnect
const subs = new Map(); // channel -> Set(fn)
let ws = null, open = false, retry = 0;
function connect() {
  ws = new WebSocket(WSS);
  ws.onopen = () => { open = true; retry = 0; for (const ch of subs.keys()) ws.send(JSON.stringify({ type: 'subscribe', channel: ch })); };
  ws.onmessage = (e) => {
    let d; try { d = JSON.parse(e.data); } catch { return; }
    if (d.type === 'ping') { ws.send(JSON.stringify({ type: 'pong' })); return; }
    if (!d.channel) return;
    const ch = d.channel.replace(':', '/');
    for (const fn of subs.get(ch) || []) fn(d);
  };
  ws.onclose = () => { open = false; if (subs.size) setTimeout(connect, Math.min(10000, 800 * 2 ** retry++)); };
  ws.onerror = () => ws.close();
}
export function subscribe(channel, fn) {
  if (!subs.has(channel)) {
    subs.set(channel, new Set());
    if (open) ws.send(JSON.stringify({ type: 'subscribe', channel }));
  }
  subs.get(channel).add(fn);
  if (!ws || ws.readyState > 1) connect();
  return () => {
    const s = subs.get(channel);
    if (!s) return;
    s.delete(fn);
    if (!s.size) { subs.delete(channel); if (open) ws.send(JSON.stringify({ type: 'unsubscribe', channel })); }
  };
}
export function applyStats(d) {
  for (const s of Object.values(d.market_stats || {})) {
    const m = markets?.find((x) => x.id === Number(s.market_id));
    if (!m) continue;
    const n = (v) => (v == null ? null : Number(v));
    m.mark = n(s.mark_price) ?? m.mark; m.index = n(s.index_price) ?? m.index; m.last = n(s.last_trade_price) ?? m.last;
    m.chg = n(s.daily_price_change) ?? m.chg; m.vol = n(s.daily_quote_token_volume) ?? m.vol; m.oi = n(s.open_interest) ?? m.oi;
    m.fund = n(s.current_funding_rate) ?? m.fund; m.fts = n(s.funding_timestamp) ?? m.fts; m.high = n(s.daily_price_high) ?? m.high; m.low = n(s.daily_price_low) ?? m.low;
  }
}
export const TF = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 };
export async function candles(m, tf, count = 500) {
  const end = Date.now(), start = end - TF[tf] * 1000 * count;
  const j = await fetch(`${REST}/candles?market_id=${m.id}&resolution=${tf}&start_timestamp=${start}&end_timestamp=${end}&count_back=${count}`).then((r) => r.json());
  return (j.c || []).map((x) => ({ time: Math.floor(x.t / 1000), open: x.o, high: x.h, low: x.l, close: x.c, value: x.V || 0 })).sort((a, b) => a.time - b.time);
}
export function fmtPx(v, m) {
  if (v == null || !isFinite(v)) return '—';
  return Number(v).toLocaleString('en-US', { minimumFractionDigits: Math.min(m?.pd ?? 2, 6), maximumFractionDigits: Math.min(m?.pd ?? 2, 6) });
}
export function nextFunding(fts) {
  const nowMs = Date.now();
  let t = fts ? fts + 3600000 : Math.ceil(nowMs / 3600000) * 3600000;
  while (t < nowMs) t += 3600000;
  const s = Math.floor((t - nowMs) / 1000);
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((x) => String(x).padStart(2, '0')).join(':');
}
