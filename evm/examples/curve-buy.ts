// Buys a coin on its bonding curve: for an exact amount of ETH (ETH_IN), or
// for a target output of at least TOKENS_OUT coins. A buy that empties the
// curve graduates the coin in the same transaction.
// Usage: NETWORK="base" TOKEN="0x…" ETH_IN="0.01" WALLET="0x…" npx tsx curve-buy.ts
//    or: NETWORK="base" TOKEN="0x…" TOKENS_OUT="1000000" WALLET="0x…" npx tsx curve-buy.ts
// Optional: SLIPPAGE_BPS (default 100 = 1%).
import { abis, checkChain, client, deadline, envAddress, envAmount, execute, fmt, lessSlippage, plusSlippage, readCoin, smallestInputFor } from "./escapehub.ts";

await checkChain();
const token = envAddress("TOKEN");
const ethIn = envAmount("ETH_IN");
const tokensOut = envAmount("TOKENS_OUT");
if ((ethIn === undefined) === (tokensOut === undefined)) throw new Error("set exactly one of ETH_IN and TOKENS_OUT");

const { market, state } = await readCoin(token);
if (state.bonded) throw new Error("this coin has graduated: buy it in its pool (pool-buy.ts)");
const quote = async (eth: bigint) =>
  ((await client.readContract({ address: market, abi: abis.market, functionName: "getBuyQuote", args: [eth] })) as readonly [bigint, bigint, bigint])[0];

// #region key
let value: bigint;
let minTokensOut: bigint;
if (ethIn !== undefined) {
  // Exact input: spend ETH_IN, receive at least the quote less the slippage.
  value = ethIn;
  minTokensOut = lessSlippage(await quote(ethIn));
} else {
  // Target output: the market only takes an exact amount of ETH, so spend the
  // smallest ETH whose quote reaches TOKENS_OUT, padded by the slippage, with
  // TOKENS_OUT itself as the minimum to receive.
  value = plusSlippage(await smallestInputFor(tokensOut!, quote, 10n ** 15n));
  minTokensOut = tokensOut!;
}

await execute("buy", {
  address: market,
  abi: abis.market,
  functionName: "buy",
  args: [minTokensOut, await deadline()],
  value,
});
// #endregion key

console.log(`spends:    ${fmt(value)} ETH`);
console.log(`receives:  at least ${fmt(minTokensOut)} coins`);
