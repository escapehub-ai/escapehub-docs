// Graduation: the buy that takes the last coins on sale completes the curve,
// and in the same transaction the market seeds a Uniswap v4 pool with the
// collected ETH and the coins held back for it, locking the liquidity for
// good. This finds what it costs to complete a coin's curve now, simulates
// that buy and prints the cost; with SEND=1 and a PRIVATE_KEY it sends the buy.
// Usage: NETWORK="base" TOKEN="0x…" WALLET="0x…" npx tsx graduate.ts
import { abis, checkChain, client, deadline, envAddress, eventsOf, execute, fmt, plusSlippage, readCoin, smallestInputFor } from "./escapehub.ts";

await checkChain();
const token = envAddress("TOKEN");
const { market, state } = await readCoin(token);
if (state.bonded) throw new Error("this coin has already graduated");

// #region key
// The smallest ETH whose quote buys every coin still on sale.
const quote = async (eth: bigint) =>
  ((await client.readContract({ address: market, abi: abis.market, functionName: "getBuyQuote", args: [eth] })) as readonly [bigint, bigint, bigint])[0];
const needed = await smallestInputFor(state.remainingSellable, quote, 10n ** 17n);

// Graduation runs inside this buy, so it needs a generous gas limit; any ETH
// beyond what completes the curve is refunded.
const { receipt } = await execute("buy (completes the curve)", {
  address: market,
  abi: abis.market,
  functionName: "buy",
  args: [state.remainingSellable, await deadline()],
  value: plusSlippage(needed),
  gas: 3_000_000n,
});
// #endregion key

console.log(`coins on sale:   ${fmt(state.remainingSellable)}`);
console.log(`ETH to complete: ${fmt(needed)} (sent with slippage: ${fmt(plusSlippage(needed))})`);
for (const e of receipt ? eventsOf(receipt) : []) {
  if (e.eventName === "Bonded") console.log(`Bonded:   curve complete`);
  if (e.eventName === "Migrated") console.log(`Migrated: pool ${String(e.args.poolId)}`);
}
