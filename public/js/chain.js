// Robinhood Chain from the browser: wallet, network switch, reads, Pons curve buy/sell.
import { store, toast, EXPLORER } from './util.js';

export const CHAIN_ID = 4663; // 0x1237
const CHAIN_HEX = '0x' + CHAIN_ID.toString(16);
const PUBLIC_RPC = 'https://rpc.mainnet.chain.robinhood.com';
const ZERO = '0x0000000000000000000000000000000000000000';
const MAX = (1n << 256n) - 1n;

// Pons bonding curve (ETH pairs). Read from live transactions on the curve contracts.
const SEL = {
  buy: '0x59a87bc1', // buy(uint256 ethIn, uint256 minTokensOut, address to) payable -> tokensOut
  sell: '0xd04c6983', // sell(uint256 tokensIn, uint256 minEthOut, address to) -> ethOut
  reserves: '0x0902f1ac', // getReserves() -> (ethReserve, tokenReserve)
  balanceOf: '0x70a08231', allowance: '0xdd62ed3e', approve: '0x095ea7b3', decimals: '0x313ce567',
};
const CURVE_FEE = 0.03; // measured: a buy returns 97% of the constant-product amount

const word = (n) => BigInt(n).toString(16).padStart(64, '0');
const addrWord = (a) => a.toLowerCase().replace(/^0x/, '').padStart(64, '0');
const big = (hex) => (hex && hex !== '0x' ? BigInt(hex.slice(0, 66)) : 0n);

export function toUnits(str, dec = 18) {
  const s = String(str).trim();
  if (!/^\d*\.?\d*$/.test(s) || s === '' || s === '.') throw new Error('Enter an amount');
  const [i, f = ''] = s.split('.');
  return BigInt(i || '0') * 10n ** BigInt(dec) + BigInt((f + '0'.repeat(dec)).slice(0, dec) || '0');
}
export function fromUnits(v, dec = 18) {
  const n = BigInt(v), base = 10n ** BigInt(dec);
  return Number(n / base) + Number(n % base) / Number(base);
}

let rpcId = 0;
async function publicRpc(method, params) {
  const r = await fetch('/api/rpc', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method, params }) });
  const j = await r.json();
  if (j.error) { const e = new Error(j.error.message || 'RPC error'); e.data = j.error.data; throw e; }
  return j.result;
}
// Reads go through the wallet when it is on our chain (its own RPC, no public rate limits), else the public node.
async function read(method, params) {
  if (window.ethereum && onChain) {
    try { return await window.ethereum.request({ method, params }); } catch (e) { if (method !== 'eth_call') throw e; return publicRpc(method, params); }
  }
  return publicRpc(method, params);
}
const call = (to, data, extra = {}) => read('eth_call', [{ to, data, ...extra }, 'latest']);

let onChain = false;
export const hasWallet = () => !!window.ethereum;

export async function account() {
  if (!window.ethereum) throw new Error('No browser wallet found. Install MetaMask, Rabby or Robinhood Wallet');
  const [a] = await window.ethereum.request({ method: 'eth_requestAccounts' });
  if (!a) throw new Error('Wallet is locked');
  const lc = a.toLowerCase();
  if (store.get('wallet', null) !== lc) { store.set('wallet', lc); dispatchEvent(new Event('wallet')); }
  return lc;
}

export async function ensureChain() {
  if (!window.ethereum) throw new Error('No browser wallet found');
  const id = await window.ethereum.request({ method: 'eth_chainId' });
  if (parseInt(id, 16) === CHAIN_ID) { onChain = true; return; }
  try {
    await window.ethereum.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: CHAIN_HEX }] });
  } catch (e) {
    if (e.code !== 4902 && !/unrecognized|not added|unknown chain/i.test(e.message || '')) throw new Error('Switch your wallet to Robinhood Chain');
    await window.ethereum.request({ method: 'wallet_addEthereumChain', params: [{ chainId: CHAIN_HEX, chainName: 'Robinhood Chain', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: [PUBLIC_RPC], blockExplorerUrls: [EXPLORER] }] });
  }
  onChain = true;
}
if (window.ethereum?.on) {
  window.ethereum.on('chainChanged', (id) => { onChain = parseInt(id, 16) === CHAIN_ID; });
  window.ethereum.on('accountsChanged', (a) => { store.set('wallet', a[0] ? a[0].toLowerCase() : null); dispatchEvent(new Event('wallet')); });
}

export const ethBalance = async (who) => big(await read('eth_getBalance', [who, 'latest']));
export const tokenBalance = async (token, who) => big(await call(token, SEL.balanceOf + addrWord(who)));
const allowance = async (token, who, spender) => big(await call(token, SEL.allowance + addrWord(who) + addrWord(spender)));
const decCache = new Map();
export async function decimals(token) {
  if (!decCache.has(token)) decCache.set(token, Number(big(await call(token, SEL.decimals).catch(() => '0x12'))) || 18);
  return decCache.get(token);
}

async function send(tx, label) {
  const hash = await window.ethereum.request({ method: 'eth_sendTransaction', params: [tx] });
  toast(`${label}: sent, waiting for the block…`);
  for (let i = 0; i < 120; i += 1) {
    await new Promise((r) => setTimeout(r, i < 10 ? 700 : 1500));
    const rc = await read('eth_getTransactionReceipt', [hash]).catch(() => null);
    if (rc) {
      if (rc.status !== '0x1') { const e = new Error(`${label} failed on-chain`); e.hash = hash; throw e; }
      return hash;
    }
  }
  const e = new Error(`${label} is still pending`); e.hash = hash; throw e;
}

const slipBps = () => BigInt(Math.round(Math.min(50, Math.max(0.1, Number(store.get('slip', 5)) || 5)) * 100));
const withSlip = (out) => (out * (10000n - slipBps())) / 10000n;

async function reserves(curve) {
  const r = (await call(curve, SEL.reserves)).slice(2);
  return [BigInt('0x' + r.slice(0, 64)), BigInt('0x' + r.slice(64, 128))];
}
const FEE_NUM = BigInt(Math.round((1 - CURVE_FEE) * 100)); // 97 / 100

// Buy quote. Matches the curve exactly (checked against simulations): tokens = T * (0.97 in) / (E + 0.97 in) on its
// virtual reserves. When the wallet can afford it, simulate the real call instead so caps near graduation show too.
export async function quoteBuy(curve, wei, who) {
  if (who) {
    try { return big(await call(curve, SEL.buy + word(wei) + word(0) + addrWord(who), { from: who, value: '0x' + wei.toString(16) })); } catch { /* cannot afford it yet: use the formula */ }
  }
  const [ethR, tokR] = await reserves(curve);
  const net = (wei * FEE_NUM) / 100n;
  return (tokR * net) / (ethR + net);
}
// Sell quote: ETH = 0.97 * E * t / (T + t). Simulated exactly once the wallet holds and has approved the tokens.
export async function quoteSell(curve, token, amount, who) {
  if (who) {
    try { return big(await call(curve, SEL.sell + word(amount) + word(0) + addrWord(who), { from: who })); } catch { /* not approved yet */ }
  }
  const [ethR, tokR] = await reserves(curve);
  return ((ethR * amount) / (tokR + amount)) * FEE_NUM / 100n;
}

// Graduated Pons tokens trade in their Uniswap v4 pool (PoolManager + PonsV2MemeHook, ETH pair, fee 0, tick spacing 200)
// through the Pons router, the same contract pons.family uses. Read from live router transactions; the server confirms the
// pool id matches this key before it sets v.pons_pool. The router takes its own 1% on the ETH side; quotes include it.
const WETH = '0x0bd7d308f8e1639fab988df18a8011f41eacad73';
const PONS = {
  router: '0x65050a9b7e5075a2ba5ced7b1b64ee66262c40dc',
  manager: '0x8366a39cc670b4001a1121b8f6a443a643e40951',
  hook: '0xe5e702641ea86f4ae6cc3cdaed2b886f976be044',
  swap: '0x4d819a2a', // swap((uint8,address,address,address,uint24,int24,address,bytes,address,bytes32)[] descs, address to, uint256 amountIn, uint256 minOut, uint256 deadline) payable -> amountOut
};
const poolSwap = (tin, tout, amt, min) => PONS.swap + word(0xa0) + addrWord(ZERO) + word(amt) + word(min) + word(Math.floor(Date.now() / 1000) + 600)
  + word(1) + word(0x20) + word(2) + addrWord(tin) + addrWord(tout) + addrWord(ZERO) + word(0) + word(200) + addrWord(PONS.hook) + word(0x140) + addrWord(PONS.manager) + word(0) + word(0);
export const inPool = (v) => !!v && v.graduated && !!v.pons_pool && (!v.quote || v.quote === ZERO);
const onCurve = (v) => !!v && !v.external && !v.graduated && (!v.quote || v.quote === ZERO) && !!v.curve;
export const canTrade = (v) => onCurve(v) || inPool(v);

// Pool quotes simulate the real router call. Buys from a wallet that can't afford the amount yet are simulated from the
// WETH contract, which holds plenty of ETH (the PoolManager itself can't be the sender). Sells can only be simulated once the router may move the tokens (after approval).
async function quotePoolBuy(v, wei, who) {
  const run = (from) => call(PONS.router, poolSwap(ZERO, v.token, wei, 0n), { from, value: '0x' + wei.toString(16) });
  try { return big(await run(who || WETH)); } catch { return big(await run(WETH)); }
}
async function quotePoolSell(v, amount, who) {
  if (who && (await allowance(v.token, who, PONS.router)) >= amount) return big(await call(PONS.router, poolSwap(v.token, ZERO, amount, 0n), { from: who }));
  return null; // unknown until approved
}
export const quoteBuyV = (v, wei, who) => (inPool(v) ? quotePoolBuy(v, wei, who) : quoteBuy(v.curve, wei, who));
export const quoteSellV = (v, amount, who) => (inPool(v) ? quotePoolSell(v, amount, who) : quoteSell(v.curve, v.token, amount, who));

// Platform fee: a plain ETH transfer to the public fee wallet, sent after the trade so the trade never waits on it.
// Holders and wallets without a configured fee pay nothing.
export const feeOf = (wei, fee) => (fee && fee.wallet && fee.bps > 0 ? (wei * BigInt(Math.round(fee.bps))) / 10000n : 0n);
async function payFee(who, fee, wei) {
  if (wei <= 0n) return null;
  try { return await send({ from: who, to: fee.wallet, value: '0x' + wei.toString(16) }, 'Platform fee'); } catch (e) {
    if (e.code === 4001 || /reject|denied|cancel/i.test(e.message || '')) return 'skipped';
    return 'failed';
  }
}

// Buy `ethAmount` (string, ETH) worth of a Pons token on its curve.
export async function buy(v, ethAmount, fee = null) {
  const who = await account();
  await ensureChain();
  const wei = toUnits(ethAmount, 18);
  if (wei <= 0n) throw new Error('Enter an amount');
  const feeWei = feeOf(wei, fee);
  const bal = await ethBalance(who);
  if (bal < wei + feeWei) throw new Error(`Not enough ETH: you have ${fromUnits(bal).toFixed(4)}`);
  if (!canTrade(v)) throw new Error(`${v.symbol} can't be traded here`);
  const pool = inPool(v);
  const out = await quoteBuyV(v, wei, who);
  if (out <= 0n) throw new Error(pool ? 'The pool returned no tokens for this amount' : 'The curve returned no tokens for this amount');
  const data = pool ? poolSwap(ZERO, v.token, wei, withSlip(out)) : SEL.buy + word(wei) + word(withSlip(out)) + addrWord(who);
  const hash = await send({ from: who, to: pool ? PONS.router : v.curve, value: '0x' + wei.toString(16), data }, `Buy ${v.symbol}`);
  const feeTx = await payFee(who, fee, feeWei);
  return { hash, out: fromUnits(out, await decimals(v.token)), fee: fromUnits(feeWei), feeTx };
}

// Sell `pct` percent (1–100) of the wallet's bag back to the curve.
export async function sell(v, pct, fee = null) {
  const who = await account();
  await ensureChain();
  const bal = await tokenBalance(v.token, who);
  if (bal === 0n) throw new Error(`You hold no ${v.symbol}`);
  const p = Math.min(100, Math.max(0, Number(pct) || 0));
  if (!p) throw new Error('Pick how much to sell');
  const amount = p >= 100 ? bal : (bal * BigInt(Math.round(p * 100))) / 10000n;
  if (!canTrade(v)) throw new Error(`${v.symbol} can't be traded here`);
  const pool = inPool(v);
  const spender = pool ? PONS.router : v.curve;
  if ((await allowance(v.token, who, spender)) < amount) {
    await send({ from: who, to: v.token, data: SEL.approve + addrWord(spender) + word(MAX) }, `Approve ${v.symbol}`);
    if (pool) for (let i = 0; i < 20 && (await allowance(v.token, who, spender)) < amount; i += 1) await new Promise((r) => setTimeout(r, 1000));
  }
  const out = await quoteSellV(v, amount, who);
  if (!out || out <= 0n) throw new Error('The pool returned no ETH for this amount');
  const data = pool ? poolSwap(v.token, ZERO, amount, withSlip(out)) : SEL.sell + word(amount) + word(withSlip(out)) + addrWord(who);
  const hash = await send({ from: who, to: spender, data }, `Sell ${v.symbol}`);
  const feeWei = feeOf(out, fee);
  const feeTx = await payFee(who, fee, feeWei);
  return { hash, out: fromUnits(out, 18), fee: fromUnits(feeWei), feeTx };
}

export const txLink = (hash) => `${EXPLORER}/tx/${hash}`;
export const dexLink = (v) => (v.pool ? `https://www.geckoterminal.com/robinhood/pools/${v.pool}` : `${EXPLORER}/token/${v.token}`);
