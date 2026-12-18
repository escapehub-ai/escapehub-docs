// Reads a coin: its market, its curve, its fees and whitelist, and its pool
// once it has graduated.
// Usage: NETWORK="base" TOKEN="0x…" npx tsx read-coin.ts
import { abis, checkChain, client, envAddress, fmt, network, poolKey, quotePool, readCoin, zeroForOneToBuy } from "./escapehub.ts";

await checkChain();
const token = envAddress("TOKEN");

// #region key
const { market, state } = await readCoin(token);
const [protocolFeeBps, creatorFeeBps] = (await client.readContract({ address: market, abi: abis.market, functionName: "bondingFeeBps" })) as readonly [bigint, bigint];
const whitelistMode = (await client.readContract({ address: market, abi: abis.market, functionName: "whitelistMode" })) as number;
const sold = state.initialSellable - state.remainingSellable;
// #endregion key

console.log(`market:          ${market}`);
console.log(`creator:         ${state.creator}`);
console.log(`creator fees:    ${state.feeRouting === 0 ? "Cashback (to each trader)" : `Sharing (fee splitter ${state.feeDestination})`}`);
console.log(`curve fees:      protocol ${protocolFeeBps} bps, creator ${creatorFeeBps} bps`);
console.log(`whitelist:       ${["none", "only listed wallets may buy", "opened"][whitelistMode] ?? whitelistMode}`);
if (!state.bonded) {
  console.log(`curve sold:      ${(Number((sold * 10_000n) / state.initialSellable) / 100).toFixed(2)}% of the coins for sale`);
  console.log(`ETH collected:   ${fmt(state.realEthCollected)}`);
} else {
  const key = poolKey(token, state.lpPoolId);
  const oneCoin = 10n ** 18n;
  const ethForOne = await quotePool(key, !zeroForOneToBuy(key, token), oneCoin);
  console.log(`graduated:       trades in the Uniswap v4 pool ${state.lpPoolId}`);
  console.log(`price:           ${fmt(ethForOne)} ETH for one coin (sell quote, after fees)`);
}
console.log(`explorer:        ${network.explorer}/address/${market}`);
