// Minimal Ethereum helpers with no dependencies: keccak-256 and personal_sign (EIP-191) signature recovery.
'use strict';

// ---------- keccak-256 ----------
const RC = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n, 0x000000000000808bn, 0x0000000080000001n,
  0x8000000080008081n, 0x8000000000008009n, 0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n, 0x8000000000008002n, 0x8000000000000080n,
  0x000000000000800an, 0x800000008000000an, 0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
];
const ROT = [0, 1, 62, 28, 27, 36, 44, 6, 55, 20, 3, 10, 43, 25, 39, 41, 45, 15, 21, 8, 18, 2, 61, 56, 14];
const M64 = (1n << 64n) - 1n;
const rotl = (x, n) => (n === 0 ? x : ((x << BigInt(n)) | (x >> BigInt(64 - n))) & M64);

function keccakF(s) {
  for (let r = 0; r < 24; r += 1) {
    const C = [0, 1, 2, 3, 4].map((x) => s[x] ^ s[x + 5] ^ s[x + 10] ^ s[x + 15] ^ s[x + 20]);
    for (let x = 0; x < 5; x += 1) {
      const D = C[(x + 4) % 5] ^ rotl(C[(x + 1) % 5], 1);
      for (let y = 0; y < 25; y += 5) s[y + x] ^= D;
    }
    const B = new Array(25);
    for (let x = 0; x < 5; x += 1) for (let y = 0; y < 5; y += 1) B[y + 5 * ((2 * x + 3 * y) % 5)] = rotl(s[x + 5 * y], ROT[x + 5 * y]);
    for (let x = 0; x < 5; x += 1) for (let y = 0; y < 5; y += 1) s[x + 5 * y] = B[x + 5 * y] ^ (~B[(x + 1) % 5 + 5 * y] & M64 & B[(x + 2) % 5 + 5 * y]);
    s[0] ^= RC[r];
  }
}

function keccak256(input) {
  const data = Buffer.isBuffer(input) ? input : Buffer.from(input);
  const rate = 136;
  const padLen = rate - (data.length % rate);
  const msg = Buffer.concat([data, Buffer.alloc(padLen)]);
  msg[data.length] ^= 0x01; msg[msg.length - 1] ^= 0x80;
  const s = new Array(25).fill(0n);
  for (let off = 0; off < msg.length; off += rate) {
    for (let i = 0; i < rate / 8; i += 1) s[i] ^= msg.readBigUInt64LE(off + i * 8);
    keccakF(s);
  }
  const out = Buffer.alloc(32);
  for (let i = 0; i < 4; i += 1) out.writeBigUInt64LE(s[i], i * 8);
  return out;
}

// ---------- secp256k1 ----------
const P = 0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2fn;
const N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
const G = [0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n, 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n];
const mod = (a, m = P) => ((a % m) + m) % m;
function inv(a, m = P) { let [lo, hi, x0, x1] = [mod(a, m), m, 1n, 0n]; while (lo > 1n) { const q = hi / lo; [lo, hi] = [hi - q * lo, lo]; [x0, x1] = [x1 - q * x0, x0]; } return mod(x0, m); }
function powmod(b, e, m = P) { let r = 1n; b = mod(b, m); while (e > 0n) { if (e & 1n) r = (r * b) % m; b = (b * b) % m; e >>= 1n; } return r; }
// Jacobian coordinates for speed
const toJ = (p) => (p ? [p[0], p[1], 1n] : null);
function fromJ(J) { if (!J || J[2] === 0n) return null; const zi = inv(J[2]); const zi2 = (zi * zi) % P; return [mod(J[0] * zi2), mod(J[1] * zi2 * zi)]; }
function dbl(J) {
  if (!J || J[1] === 0n) return null;
  const [X, Y, Z] = J; const Y2 = (Y * Y) % P; const S = (4n * X * Y2) % P; const M = (3n * X * X) % P;
  const X3 = mod(M * M - 2n * S); const Y3 = mod(M * (S - X3) - 8n * Y2 * Y2); const Z3 = (2n * Y * Z) % P;
  return [X3, Y3, Z3];
}
function add(A, B) {
  if (!A) return B; if (!B) return A;
  const [X1, Y1, Z1] = A, [X2, Y2, Z2] = B;
  const Z1Z1 = (Z1 * Z1) % P, Z2Z2 = (Z2 * Z2) % P;
  const U1 = (X1 * Z2Z2) % P, U2 = (X2 * Z1Z1) % P, S1 = (Y1 * Z2 * Z2Z2) % P, S2 = (Y2 * Z1 * Z1Z1) % P;
  if (U1 === U2) return S1 === S2 ? dbl(A) : null;
  const H = mod(U2 - U1), R = mod(S2 - S1), H2 = (H * H) % P, H3 = (H * H2) % P, U1H2 = (U1 * H2) % P;
  const X3 = mod(R * R - H3 - 2n * U1H2); const Y3 = mod(R * (U1H2 - X3) - S1 * H3); const Z3 = (H * Z1 * Z2) % P;
  return [X3, Y3, Z3];
}
function mul(p, k) { let R = null, Q = toJ(p); k = mod(k, N); while (k > 0n) { if (k & 1n) R = add(R, Q); Q = dbl(Q); k >>= 1n; } return fromJ(R); }
const big = (buf) => BigInt('0x' + Buffer.from(buf).toString('hex'));
const hex32 = (n) => n.toString(16).padStart(64, '0');

function addressOf(pub) {
  const raw = Buffer.from(hex32(pub[0]) + hex32(pub[1]), 'hex');
  return '0x' + keccak256(raw).subarray(12).toString('hex');
}

// Recover the signer of a 32-byte hash from r, s and the recovery id (0/1).
function recover(hash, r, s, recid) {
  if (r <= 0n || r >= N || s <= 0n || s >= N) throw new Error('bad signature');
  const x = r;
  const alpha = mod(x * x * x + 7n);
  let y = powmod(alpha, (P + 1n) / 4n);
  if ((y & 1n) !== BigInt(recid & 1)) y = P - y;
  const R = [x, y];
  const e = big(hash);
  const ri = inv(r, N);
  const Q = fromJ(add(toJ(mul(R, mod(s * ri, N))), toJ(mul(G, mod(-e * ri, N)))));
  if (!Q) throw new Error('bad signature');
  return Q;
}

// EIP-191 personal_sign: "\x19Ethereum Signed Message:\n" + len + message
function hashPersonal(message) {
  const m = Buffer.from(message, 'utf8');
  return keccak256(Buffer.concat([Buffer.from(`\x19Ethereum Signed Message:\n${m.length}`, 'utf8'), m]));
}
function recoverPersonal(message, sigHex) {
  const sig = Buffer.from(String(sigHex).replace(/^0x/, ''), 'hex');
  if (sig.length !== 65) throw new Error('signature must be 65 bytes');
  let v = sig[64]; if (v >= 27) v -= 27;
  if (v !== 0 && v !== 1) throw new Error('bad recovery id');
  return addressOf(recover(hashPersonal(message), big(sig.subarray(0, 32)), big(sig.subarray(32, 64)), v));
}

// Test helper only: deterministic-k signing (not for production keys).
function signPersonal(message, priv) {
  const h = hashPersonal(message); const e = big(h); const d = BigInt(priv);
  for (let k = mod(big(keccak256(Buffer.concat([h, Buffer.from(hex32(d), 'hex')]))), N); ; k = mod(k + 1n, N)) {
    const R = mul(G, k); const r = mod(R[0], N); if (r === 0n) continue;
    let s = mod(inv(k, N) * (e + r * d), N); if (s === 0n) continue;
    let recid = Number(R[1] & 1n);
    if (s > N / 2n) { s = N - s; recid ^= 1; }
    return '0x' + hex32(r) + hex32(s) + (27 + recid).toString(16);
  }
}
const addressFromPrivate = (priv) => addressOf(mul(G, BigInt(priv)));

module.exports = { keccak256, recoverPersonal, hashPersonal, signPersonal, addressFromPrivate };
