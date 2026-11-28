'use strict';

const address = (process.env.PROJECT_TOKEN_ADDRESS || '').trim().toLowerCase();
const symbol = (process.env.PROJECT_TOKEN_SYMBOL || '').trim().replace(/^\$/, '');

const buyAddress = /^0x[0-9a-f]{40}$/.test(address) && !/^0x0+$/.test(address) ? address : null;
// Holder access requires a ticker as well as a valid contract address.
const enabled = buyAddress && /^[A-Za-z0-9][A-Za-z0-9._-]{0,23}$/.test(symbol);
// PROJECT_TOKEN_TICKER marks the official token without turning on holder access.
const t = (process.env.PROJECT_TOKEN_TICKER || '').trim().replace(/^\$/, '');
const ticker = /^[A-Za-z0-9][A-Za-z0-9._-]{0,23}$/.test(t) ? t : null;
module.exports = { ticker, buyAddress, address: enabled ? buyAddress : null, symbol: enabled ? symbol : null };
