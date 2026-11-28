# Koryfi

AI terminal for Robinhood Chain. Every Pons launch, read from the top: fake X check, Dev DNA, safety score, live trades, wallet tracker, perps and Ask AI.

Live at **[koryfi.xyz](https://koryfi.xyz)** · X **[@koryfi_xyz](https://x.com/koryfi_xyz)**

## What's in this repository

| Part | Status |
|---|---|
| Web app (`public/`): every screen, chart and trade ticket you use on koryfi.xyz | Open |
| Fake X check (`lib/xcheck.js`) | Open |
| Wallet signature helpers (`lib/eth.js`) | Open |
| Official token config (`lib/project-token.js`) | Open |
| Chain indexer, scoring, Dev DNA, API server | Closed |

The parts that touch your wallet and decide what a tag means are open, so you can check them. The indexer and server that build the data stay closed.

## Your wallet, your keys

- Koryfi never asks for a seed phrase or a private key, and never holds funds.
- Every trade is built in your browser (`public/js/chain.js`) and signed by your own wallet on Robinhood Chain (chain ID 4663). You see the exact amount and contract before you confirm.
- Bonding-curve trades go straight to the token's Pons curve. Graduated tokens go through the Pons router into the token's own pool, the same route pons.family uses. Your slippage setting sets the minimum you receive.
- Selling asks for one approval of that token to the curve or the Pons router, and nothing else.
- Holder sign-in is a plain message signature (EIP-191). It can't move funds.

## How the tags work

**Fake X check** (`lib/xcheck.js`). Pons lets a creator link their X account by signing in with X, so that link can't be faked.

- **X LINKED**: the X on the token is the X its creator linked on Pons.
- **X NOT LINKED**: the creator linked no X on Pons, so the token's X can't be confirmed.
- **FAKE X**: the creator linked a different X, or that X is linked on Pons by another wallet. Whoever launched the token doesn't own that account.

**Koryfi score** (0–100) starts neutral and moves on what the chain shows: the dev selling, a heavy dev bag, a creator with past dumps, snipers in the first blocks, top 10 concentration, too few buyers, a fake X. Real buyers, volume, links and graduating to a pool push it up. Every flag behind the number is shown on the token page.

**Dev DNA**: every earlier launch of the same creator and how it ended (graduated, dumped, dead, live), where the dev wallet was first funded from, and dev sells as they land.

**Official / Unofficial**: the official $KORYFI contract is marked Official. Any other token using the name or ticker is marked Unofficial.

## Data sources

- Pons launches and trades: read straight from Robinhood Chain logs.
- Pools and prices: GeckoTerminal.
- Wallets: Robinhood Chain Blockscout.
- Perps: Lighter's Robinhood Chain API, from the browser.
- Creator X links: Pons public profiles.

## Contact

Only on X: [@koryfi_xyz](https://x.com/koryfi_xyz). We never DM first.

© Koryfi. All rights reserved. Source is published for review; no license to copy or redistribute is granted.
