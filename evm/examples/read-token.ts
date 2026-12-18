// Reads a coin's name, symbol, decimals and fixed supply, and one wallet's
// balance of it. Standard ERC-20 calls only.
// Usage: NETWORK="base" TOKEN="0x…" WALLET="0x…" npx tsx read-token.ts
import { address, balanceOf, checkChain, formatUnits, network, readToken } from "./evm.ts";

const token = address("TOKEN");
const wallet = address("WALLET");
await checkChain();

// #region key
const { name, symbol, decimals, totalSupply } = await readToken(token);
const balance = await balanceOf(token, wallet);

console.log(`coin:          ${name} (${symbol}) on ${network.name}`);
console.log(`total supply:  ${formatUnits(totalSupply, decimals)} ${symbol}`);
console.log(`wallet holds:  ${formatUnits(balance, decimals)} ${symbol}`);
// #endregion key
console.log(`explorer:      ${network.explorer}/token/${token}`);
