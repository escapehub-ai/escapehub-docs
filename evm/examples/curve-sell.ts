// Sells a coin back to its bonding curve in one transaction: the coin's
// ERC-1363 transferAndCall pushes the coins to the market, which pays ETH.
// No approval is needed. Sell an exact number of coins (TOKENS_IN, or "all"),
// or sell for a target output of at least ETH_OUT ETH.
// Usage: NETWORK="base" TOKEN="0x…" TOKENS_IN="1000000" WALLET="0x…" npx tsx curve-sell.ts
//    or: NETWORK="base" TOKEN="0x…" ETH_OUT="0.001" WALLET="0x…" npx tsx curve-sell.ts
// Optional: SLIPPAGE_BPS (default 100 = 1%).
import { encodeAbiParameters, parseAbiParameters } from "viem";
import { abis, actor, checkChain, client, deadline, envAddress, envAmount, execute, fmt, lessSlippage, plusSlippage, readCoin, smallestInputFor, tokenBalance } from "./escapehub.ts";

await checkChain();
const token = envAddress("TOKEN");
const balance = await tokenBalance(token, actor());
const tokensIn = process.env.TOKENS_IN === "all" ? balance : envAmount("TOKENS_IN");
const ethOut = envAmount("ETH_OUT");
if ((tokensIn === undefined) === (ethOut === undefined)) throw new Error("set exactly one of TOKENS_IN and ETH_OUT");

const { market, state } = await readCoin(token);
if (state.bonded) throw new Error("this coin has graduated: sell it in its pool (pool-sell.ts)");
const quote = async (coins: bigint) =>
  ((await client.readContract({ address: market, abi: abis.market, functionName: "getSellQuote", args: [coins] })) as readonly [bigint, bigint, bigint])[0];

// #region key
let amount: bigint;
let minEthOut: bigint;
if (tokensIn !== undefined) {
  amount = tokensIn;
  minEthOut = lessSlippage(await quote(tokensIn));
} else {
  // Target output: the market only takes an exact number of coins, so sell
  // the fewest coins whose quote reaches ETH_OUT, padded by the slippage, with
  // ETH_OUT itself as the minimum to receive.
  amount = plusSlippage(await smallestInputFor(ethOut!, quote, 10n ** 18n));
  minEthOut = ethOut!;
}
if (amount > balance) throw new Error(`the wallet holds ${fmt(balance)} coins, the sale needs ${fmt(amount)}`);

// The market reads (minEthOut, deadline) from the transfer's data.
const data = encodeAbiParameters(parseAbiParameters("uint256, uint256"), [minEthOut, await deadline()]);
await execute("transferAndCall", {
  address: token,
  abi: abis.token,
  functionName: "transferAndCall",
  args: [market, amount, data],
});
// #endregion key

console.log(`sells:     ${fmt(amount)} coins`);
console.log(`receives:  at least ${fmt(minEthOut)} ETH`);
