// Static pages: about, docs, roadmap, API, settings, security, terms.
import { store, toast, ICON, OFFICIAL, HOLDERS } from './util.js';

const PAGES = {
  docs: () => `<div class="doc"><h1>How Koryfi works</h1>
    <p>Koryfi is a trading terminal for Robinhood Chain. It reads the chain directly, so what you see is what happened on-chain, seconds ago.</p>
    <h2>Board</h2><p><b>New</b> lists fresh Pons launches. <b>Almost bonded</b> lists tokens closest to filling their bonding curve. <b>In pool</b> lists tokens that graduated and now trade on a DEX. Every card shows market cap, holders, how much the top 10 wallets hold, whether the creator sold, how much was sniped in the first blocks, and the bonding progress.</p>
    <h2>The Koryfi score</h2><p>A 1–100 read of on-chain risk. It starts at 55 and moves with what the chain shows: it drops when the creator sells or holds a big bag, when snipers took a large share in the first blocks, when the top 10 wallets hold most of the supply, or when very few wallets have bought. It rises with real demand, socials and graduation. <b>70+</b> is strong, <b>45–69</b> fair, below 45 weak. It is a quick read, not financial advice.</p>
    <h2>Token page</h2><p>Live candles from every curve trade (or the pool chart after graduation), trades, holders, top traders with realised PnL, snipers and the creator's other launches.</p>
    <h2>Live and Tracker</h2><p><b>Live</b> streams every Pons buy and sell as it lands. <b>Tracker</b> follows the wallets you add and ranks the best traders of the last 24 hours.</p>
    <h2>Fake X check</h2><p>Pons lets a creator link their X account by signing in with X, so that link can't be faked. Koryfi compares the X a token links to with the X its creator linked on Pons. If they differ, or the token's X is linked on Pons by a different wallet, the token gets a red FAKE X tag and a lower score: whoever launched it does not own that X account. A green X LINKED tag means they match. A yellow X NOT LINKED tag means the creator has linked no X on Pons, so the token's X can't be confirmed.</p>
    <h2>Trading</h2><p>Buy and sell Pons tokens that are still on their bonding curve and paired with ETH, from the token page or the Quick buy button on the board. Your wallet switches to Robinhood Chain (chain ID 4663), you confirm the exact amount, and the least you will receive is set by your slippage in Settings. The curve keeps a 3% fee; Koryfi takes nothing. Selling asks for a one-time approval first. Graduated Pons tokens trade the same way in their pool, routed through the Pons router (the same route pons.family uses); the estimate already includes the pool and router fees. Other pools open on GeckoTerminal.</p>
    <h2>Perps</h2><p>Perpetual futures run on Lighter's Robinhood Chain deployment. Koryfi shows the live order book, trades, candles, funding and whales. Orders are signed in Robinhood Wallet, where Lighter perps live; the ticket here sizes the trade against the live book first.</p>
    <h2>Ask AI</h2><p>Ask about any ticker or paste a contract address. Koryfi answers from the same live chain data you see on the board.</p></div>`,
  roadmap: () => `<div class="doc"><h1>Roadmap</h1><p>What we are building, in order.</p><div class="road">${[
    ['Live', 'up', 'Board, token pages, safety score, live trades, trending, wallet tracker, LP, perps data, funding radar'],
    ['Live', 'up', 'Buy and sell on Pons curves from your own wallet, with quick-buy presets and slippage control'],
    ['Live', 'up', 'Ask AI on live chain data, with follow-up questions'],
    ...(HOLDERS ? [['Live', 'up', '<a class="acc" href="/holders" data-link>Holder access</a>: Holder ($20) gets instant alerts and the holder tag; Pro ($60) adds Pro Ask AI and early access']] : []),
    ['Live', 'up', 'Dev DNA: every creator\'s past launches and how they ended, where the wallet was funded from, live dev sells'],
    ['Live', 'up', 'Trade graduated Pons tokens in-app: buy and sell straight in their pool'],
    ['Next', 'acc', 'Trade USDG pairs and other Robinhood Chain pools in-app through the best route'],
    ['Live', 'up', 'Alerts: dev sells, graduations, near-graduation, whale buys and tracked wallets, instant for holders'],
    ['Soon', 'warn', 'Alerts on your phone with Koryfi closed (push)'],
    ['Soon', 'warn', 'Add liquidity to pools straight from the LP page'],
    ['Later', 'dim', 'Copy-trading from the tracker leaderboard'],
  ].map(([s, c, t]) => `<div class="panel"><h3><span class="pill ${c}" style="background:var(--panel2)">${s}</span></h3><p style="margin:0">${t}</p></div>`).join('')}</div></div>`,
  reviews: () => `<div class="doc"><h1>Reviews</h1>
    <p>Tell us what works, what doesn't, and what you'd like to see next. We read every review.</p>
    <form id="rf" style="display:grid;gap:10px;margin-top:14px">
      <select name="rating" required style="padding:12px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:inherit">
        <option value="5">5 · Great</option><option value="4">4 · Good</option><option value="3" selected>3 · Okay</option><option value="2">2 · Poor</option><option value="1">1 · Bad</option>
      </select>
      <input name="name" maxlength="60" placeholder="Name or handle (optional)" style="padding:12px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:inherit">
      <textarea name="text" rows="6" minlength="5" maxlength="1500" required placeholder="Your review" style="padding:12px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:inherit"></textarea>
      <input name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
      <button class="btn brand" type="submit" style="justify-self:start">Send review</button>
    </form></div>`,
  contact: () => `<div class="doc"><h1>Contact</h1>
    <p>Send us a message. We read everything, but we never reply from a DM first.</p>
    <form id="cf" style="display:grid;gap:10px;margin-top:14px">
      <input name="contact" maxlength="120" placeholder="How to reach you back (optional: X handle or email)" style="padding:12px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:inherit">
      <textarea name="message" rows="6" maxlength="1500" required placeholder="What's on your mind?" style="padding:12px;border-radius:10px;border:1px solid var(--line);background:var(--panel2);color:inherit"></textarea>
      <input name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true">
      <button class="btn brand" type="submit" style="justify-self:start">Send</button>
    </form>
    <p class="dim" style="font-size:13px">Or find us on X: <a href="https://x.com/koryfi_xyz" target="_blank" rel="noopener">@koryfi_xyz</a>. Anyone who DMs you first claiming to be us is not us.</p></div>`,
  about: () => `<div class="doc"><h1>About Koryfi</h1>
    <p>Koryfi is an AI terminal for Pons launches on Robinhood Chain. It reads straight from the chain: launches, trades, holders, snipers and creators.</p>
    <h2>Contact</h2><p>Only on X: <a href="https://x.com/koryfi_xyz" target="_blank" rel="noopener">@koryfi_xyz</a>. We never DM first. If someone messages you privately claiming to be us, it is not us.${OFFICIAL ? ' The project token is marked Official in the terminal.' : ''}</p>
    <h2>How the score works</h2><p>Every token starts at 55 out of 100, then points are added or taken away from public data only.</p>
    <p><b>Penalties</b><br>Dev sold any tokens: −18 (<code>dev_sold</code>)<br>Dev holds more than 8% of supply: −10 (<code>dev_heavy</code>)<br>Snipers, meaning buyers in the first blocks after launch, hold more than 15%: −14 (<code>snipers</code>)<br>Top 10 holders own more than 55%: −12 (<code>top10_heavy</code>)<br>Fewer than 5 buyers: −10 (<code>few_buyers</code>)</p>
    <p><b>Bonuses</b><br>25 or more buyers: +12<br>80 or more buyers: +8 more<br>Has an X account or website: +6<br>More than 1 ETH traded in the last hour: +6<br>Graduated to a pool: +10</p>
    <p><b>Bands</b><br>Strong: 70 and up<br>Fair: 45 to 69<br>Weak: below 45</p>
    <p>The score is a quick, explainable read, not a guarantee. It can't see everything, and new tokens can still go to zero. Nothing here is financial advice.</p></div>`,
  api: () => `<div class="doc"><h1>API</h1><p>Koryfi's data is public and free while we are in beta. All endpoints return JSON.</p>
    <h2>Pons</h2><p><code>GET /api/board</code> new, almost bonded and in-pool columns<br><code>GET /api/token/{address}</code> full token read with trades, holders, snipers<br><code>GET /api/candles?token=&amp;tf=1m|5m|15m|1h</code><br><code>GET /api/trending?win=5m|1h|6h|24h</code><br><code>GET /api/live?since={unix}</code> and <code>GET /api/stream</code> (server-sent events)</p>
    <h2>Wallets and pools</h2><p><code>GET /api/tracker?wallets=a,b</code> returns the trades of those wallets, plus <code>top</code>: the top wallets by net ETH across indexed trades<br><code>GET /api/portfolio?wallet=</code> <code>GET /api/pools</code> <code>GET /api/trending-pools</code></p>
    <h2>Search and live feed</h2><p><code>GET /api/search?q=</code> find tokens by symbol, name or address<br><code>GET /api/live?since=&amp;limit=</code> recent trades across all tokens<br><code>GET /api/stats</code> launches, graduations and 24h volume<br><code>GET /api/stream</code> server-sent events for live updates</p>
    <h2>Example</h2><p><code>curl https://koryfi.xyz/api/board</code></p>
    <h2>Notes</h2><p>Data is free while we are in beta. A token's <code>score</code>, <code>band</code> and <code>flags</code> follow the rules on the About page. Net ETH in <code>top</code> is ETH received from sells minus ETH spent on buys, so it is not profit: a wallet can still hold tokens it never sold.</p>
    <h2>AI</h2><p><code>POST /api/ask</code> with <code>{"q": "...", "token": "0x..."}</code></p><p>Please keep it under a request per second. Perps data comes straight from Lighter's public API.</p></div>`,
  security: () => `<div class="doc"><h1>Security</h1><p>Koryfi never asks for your seed phrase or private key, and never holds your funds.</p>
    <h2>Connecting a wallet</h2><p>Connecting only shares your public address. Nothing is signed until you press Buy, Sell or Sign in, and your wallet shows every request before you confirm. Selling asks for one approval of that token to its curve or the Pons router, nothing else.</p>
    <h2>How trading works</h2><p>Every trade is signed in your own wallet, with the exact amount, slippage and route shown before you confirm.</p>
    <h2>Open code</h2><p>The trade ticket, wallet sign-in and the fake X check are public, so you can read exactly what you sign: <a class="acc" href="https://github.com/miho1996/koryfi" target="_blank" rel="noopener">github.com/miho1996/koryfi</a>.</p>
    <h2>Stay safe</h2><p>Check the contract address before you buy. Koryfi will only ever link to its own domain. Report anything suspicious on X.</p></div>`,
  terms: () => `<div class="doc"><h1>Terms</h1><p>Koryfi shows public blockchain data for information only. Nothing here is financial advice. New tokens are extremely risky and can go to zero. Perpetual futures use leverage and you can lose all the funds you add. You are responsible for your own decisions and for following the laws where you live. Data can be delayed or wrong; always verify on-chain.</p></div>`,
  settings: () => {
    const p = store.get('presets', [0.01, 0.05, 0.1, 0.5]);
    return `<div class="page settings" style="max-width:720px"><h1>Settings</h1><p class="lead">Saved in this browser.</p>
      <section class="panel"><b>Trading</b>
        <label>Quick-buy amount (ETH)<input type="number" step="0.01" min="0" id="quick" value="${store.get('quick', 0.05)}"></label>
        <label>Buy presets (ETH)<input type="text" id="presets" value="${p.join(', ')}"></label>
        <label>Slippage (%)<input type="number" step="0.1" min="0.1" id="slip" value="${store.get('slip', 5)}"></label>
      </section>
      <section class="panel" style="margin-top:10px"><b>Display</b>
        <label>Chart currency<select id="unit" class="chip"><option value="usd">USD</option><option value="eth">ETH</option></select></label>
        <label>Default chart<select id="metric" class="chip"><option value="price">Price</option><option value="mcap">Market cap</option></select></label>
      </section>
      <div style="margin-top:14px;display:flex;gap:8px"><button class="btn pri" type="button" id="save">Save</button><button class="btn" type="button" id="reset">Reset</button></div></div>`;
  },
};

export function render(el, [name]) {
  el.innerHTML = PAGES[name]();
  if (name === 'settings') {
    el.querySelector('#unit').value = store.get('unit', 'usd');
    el.querySelector('#metric').value = store.get('metric', 'price');
    el.querySelector('#save').addEventListener('click', () => {
      store.set('quick', Number(el.querySelector('#quick').value) || 0.05);
      const pr = el.querySelector('#presets').value.split(',').map(Number).filter((x) => x > 0).slice(0, 4);
      if (pr.length) store.set('presets', pr);
      store.set('slip', Number(el.querySelector('#slip').value) || 5);
      store.set('unit', el.querySelector('#unit').value);
      store.set('metric', el.querySelector('#metric').value);
      toast('Saved');
    });
    el.querySelector('#reset').addEventListener('click', () => { ['quick', 'presets', 'slip', 'unit', 'metric'].forEach((k) => store.set(k, null)); toast('Reset'); dispatchEvent(new Event('route')); });
  }
  document.title = name[0].toUpperCase() + name.slice(1) + ' · Koryfi';
  void ICON;
  if (name === 'reviews') {
    el.querySelector('#rf').onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target, data = Object.fromEntries(new FormData(f));
      try {
        const r = await fetch('/api/review', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
        const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Failed');
        f.reset(); toast('Thank you. Your review is in.');
      } catch (err) { toast(err.message); }
    };
  }
  if (name === 'contact') {
    el.querySelector('#cf').onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target, data = Object.fromEntries(new FormData(f));
      try {
        await fetch('/api/contact', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) }).then(async (r) => { const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Failed'); });
        f.reset(); toast('Sent. Thank you.');
      } catch (err) { toast(err.message); }
    };
  }
  return () => { document.title = 'Koryfi · AI terminal for Robinhood Chain'; };
}
