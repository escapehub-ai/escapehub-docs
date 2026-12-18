// Sells a graduated coin in its Uniswap v4 pool in one transaction: the
// coin's ERC-1363 transferAndCall pushes the coins to EscapeSwapRouter with
// the swap in the data, and the router pays out native ETH. No approval is
// needed. Sell an exact number of coins (TOKENS_IN, or "all"), or sell for a
// target output of at least ETH_OUT ETH.
// Usage: NETWORK="base" TOKEN="0x…" TOKENS_IN="1000000" WALLET="0x…" npx tsx pool-sell.ts
//    or: NETWORK="base" TOKEN="0x…" ETH_OUT="0.001" WALLET="0x…" npx tsx pool-sell.ts
// Optional: SLIPPAGE_BPS (default 100 = 1%).
import { concat, encodeAbiParameters, keccak256, parseAbiParameters, slice, toBytes } from "viem";
import { abis, actor, checkChain, contracts, deadline, envAddress, envAmount, execute, fmt, lessSlippage, plusSlippage, poolKey, quotePool, readCoin, smallestInputFor, tokenBalance, zeroForOneToBuy } from "./escapehub.ts";

await checkChain();
const token = envAddress("TOKEN");
const balance = await tokenBalance(token, actor());
const tokensIn = process.env.TOKENS_IN === "all" ? balance : envAmount("TOKENS_IN");
const ethOut = envAmount("ETH_OUT");
if ((tokensIn === undefined) === (ethOut === undefined)) throw new Error("set exactly one of TOKENS_IN and ETH_OUT");

const { state } = await readCoin(token);
if (!state.bonded) throw new Error("this coin is still on its curve: sell it there (curve-sell.ts)");

// #region key
const key = poolKey(token, state.lpPoolId);
const zeroForOne = !zeroForOneToBuy(key, token);
const quote = (coins: bigint) => quotePool(key, zeroForOne, coins);

let amount: bigint;
let minEthOut: bigint;
if (tokensIn !== undefined) {
  amount = tokensIn;
  minEthOut = lessSlippage(await quote(tokensIn));
} else {
  // Target output: the pool takes exact-input swaps only, so sell the fewest
  // coins whose quote reaches ETH_OUT, padded by the slippage, with ETH_OUT as
  // the minimum to receive.
  amount = plusSlippage(await smallestInputFor(ethOut!, quote, 10n ** 18n));
  minEthOut = ethOut!;
}
if (amount > balance) throw new Error(`the wallet holds ${fmt(balance)} coins, the sale needs ${fmt(amount)}`);

// The router's single-hop payload: version 0x01, the tag
// bytes4(keccak256("ERC1363_SINGLE_HOP")), then the swap, unwrapping the ETH.
const tag = slice(keccak256(toBytes("ERC1363_SINGLE_HOP")), 0, 4);
const swap = encodeAbiParameters(
  parseAbiParameters("(address currency0, address currency1, uint24 fee, int24 tickSpacing, address hooks), bool, uint256, uint256, bool"),
  [key, zeroForOne, minEthOut, await deadline(), true],
);
await execute("transferAndCall", {
  address: token,
  abi: abis.token,
  functionName: "transferAndCall",
  args: [contracts.escapeSwapRouter, amount, concat(["0x01", tag, swap])],
});
// #endregion key

console.log(`sells:     ${fmt(amount)} coins`);
console.log(`receives:  at least ${fmt(minEthOut)} ETH`);
