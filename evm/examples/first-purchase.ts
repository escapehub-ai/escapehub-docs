// Step 2 of a staged launch: the first purchase creates the signed coin and
// buys it in one transaction. Anyone can make it; of two racing first
// buyers, one creates the coin and the other's transaction reverts with
// StagedTokenAlreadyCreated, buying nothing.
// Usage: NETWORK="base" LAUNCH="launch.json" BUY_ETH="0.01" WALLET="0x…" npx tsx first-purchase.ts
import { readFileSync } from "node:fs";
import { type Address, type Hex } from "viem";
import { abis, checkChain, client, contracts, deadline, env, envAmount, execute, fmt, lessSlippage, type Launch } from "./escapehub.ts";

await checkChain();
const { launch, signature, token } = JSON.parse(readFileSync(env("LAUNCH"), "utf8")) as { launch: Launch; signature: Hex; token: Address };
const buyEth = envAmount("BUY_ETH");
if (!buyEth) throw new Error("set BUY_ETH: a staged coin is created only with a purchase");

// #region key
// The fresh curve's quote, less the slippage, is the minimum to receive.
const quoted = (await client.readContract({ address: contracts.tokenFactory, abi: abis.tokenFactory, functionName: "quoteInitialBuy", args: [buyEth] })) as bigint;
const minTokensOut = lessSlippage(quoted);

await execute("createStagedTokenAndBuy", {
  address: contracts.tokenFactory,
  abi: abis.tokenFactory,
  functionName: "createStagedTokenAndBuy",
  args: [launch, signature, minTokensOut, await deadline()],
  value: buyEth,
});
// #endregion key

console.log(`coin:      ${token}`);
console.log(`buys:      at least ${fmt(minTokensOut)} coins for ${fmt(buyEth)} ETH`);
