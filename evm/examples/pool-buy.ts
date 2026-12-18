// Buys a graduated coin in its Uniswap v4 pool through EscapeSwapRouter: for
// an exact amount of ETH (ETH_IN), or for a target output of at least
// TOKENS_OUT coins. The pool's hook takes the fees inside the swap, so the
// Quoter's answer is already net of them.
// Usage: NETWORK="base" TOKEN="0x…" ETH_IN="0.01" WALLET="0x…" npx tsx pool-buy.ts
//    or: NETWORK="base" TOKEN="0x…" TOKENS_OUT="1000000" WALLET="0x…" npx tsx pool-buy.ts
// Optional: SLIPPAGE_BPS (default 100 = 1%).
import { abis, checkChain, contracts, deadline, envAddress, envAmount, execute, fmt, lessSlippage, plusSlippage, poolKey, quotePool, readCoin, smallestInputFor, zeroForOneToBuy } from "./escapehub.ts";

await checkChain();
const token = envAddress("TOKEN");
const ethIn = envAmount("ETH_IN");
const tokensOut = envAmount("TOKENS_OUT");
if ((ethIn === undefined) === (tokensOut === undefined)) throw new Error("set exactly one of ETH_IN and TOKENS_OUT");

const { state } = await readCoin(token);
if (!state.bonded) throw new Error("this coin is still on its curve: buy it there (curve-buy.ts)");

// #region key
const key = poolKey(token, state.lpPoolId);
const zeroForOne = zeroForOneToBuy(key, token);
const quote = (eth: bigint) => quotePool(key, zeroForOne, eth);

let amountIn: bigint;
let minAmountOut: bigint;
if (ethIn !== undefined) {
  amountIn = ethIn;
  minAmountOut = lessSlippage(await quote(ethIn));
} else {
  // Target output: the pool takes exact-input swaps only, so spend the
  // smallest input whose quote reaches TOKENS_OUT, padded by the slippage,
  // with TOKENS_OUT as the minimum to receive.
  amountIn = plusSlippage(await smallestInputFor(tokensOut!, quote, 10n ** 15n));
  minAmountOut = tokensOut!;
}

// Native ETH in: the router wraps it, swaps, and sends the coins to you.
await execute("swapExactInput", {
  address: contracts.escapeSwapRouter,
  abi: abis.router,
  functionName: "swapExactInput",
  args: [key, zeroForOne, amountIn, minAmountOut, await deadline()],
  value: amountIn,
});
// #endregion key

console.log(`spends:    ${fmt(amountIn)} ETH`);
console.log(`receives:  at least ${fmt(minAmountOut)} coins`);
