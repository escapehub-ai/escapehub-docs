// Swaps one graduated coin for another in one transaction: EscapeSwapRouter
// sells TOKEN_IN for wrapped ETH in its pool and buys TOKEN_OUT with it in
// the other. This is the one swap that needs an approval: the router pulls
// TOKEN_IN with transferFrom. Without SEND=1 the approval is only simulated,
// so the swap is simulated as if the approval had landed.
// Usage: NETWORK="base" TOKEN_IN="0x…" TOKEN_OUT="0x…" AMOUNT_IN="1000000" WALLET="0x…" npx tsx pool-swap.ts
// Optional: SLIPPAGE_BPS (default 100 = 1%).
import { type Address, type Hex, encodeAbiParameters, keccak256, parseAbiParameters, toHex } from "viem";
import { abis, actor, checkChain, client, contracts, deadline, envAddress, envAmount, execute, explain, fmt, lessSlippage, poolKey, quotePool, readCoin, sending, zeroForOneToBuy } from "./escapehub.ts";

await checkChain();
const tokenIn = envAddress("TOKEN_IN");
const tokenOut = envAddress("TOKEN_OUT");
const amountIn = envAmount("AMOUNT_IN");
if (!amountIn) throw new Error("set AMOUNT_IN");

const [a, b] = await Promise.all([readCoin(tokenIn), readCoin(tokenOut)]);
if (!a.state.bonded || !b.state.bonded) throw new Error("both coins must have graduated");

// A coin keeps its allowances in the mapping at storage slot 4, so
// allowance(owner, spender) is stored at
// keccak256(abi.encode(spender, keccak256(abi.encode(owner, 4)))).
const ALLOWANCES_SLOT = 4n;
function allowanceSlot(owner: Address, spender: Address): Hex {
  const inner = keccak256(encodeAbiParameters(parseAbiParameters("address, uint256"), [owner, ALLOWANCES_SLOT]));
  return keccak256(encodeAbiParameters(parseAbiParameters("address, bytes32"), [spender, inner]));
}

// A state override that sets allowance(owner, spender) to amount for one
// simulation, as the approval would. It is read back first, so a coin that
// keeps it elsewhere stops here instead of failing the swap.
async function assumeApproved(token: Address, owner: Address, spender: Address, amount: bigint) {
  const stateOverride = [{ address: token, stateDiff: [{ slot: allowanceSlot(owner, spender), value: toHex(amount, { size: 32 }) }] }];
  let readBack: bigint;
  try {
    readBack = (await client.readContract({ address: token, abi: abis.token, functionName: "allowance", args: [owner, spender], stateOverride })) as bigint;
  } catch (error) {
    throw new Error(`could not read the allowance with a state override: ${explain(error)}`);
  }
  if (readBack !== amount) {
    throw new Error(`the allowance override on ${token} reads back ${readBack}, not ${amount}: the coin does not keep allowances at slot ${ALLOWANCES_SLOT}`);
  }
  return stateOverride;
}

// #region key
// Hop A sells TOKEN_IN for wrapped ETH; hop B buys TOKEN_OUT with it.
const keyA = poolKey(tokenIn, a.state.lpPoolId);
const keyB = poolKey(tokenOut, b.state.lpPoolId);
const zeroForOneA = !zeroForOneToBuy(keyA, tokenIn);
const zeroForOneB = zeroForOneToBuy(keyB, tokenOut);
const middle = await quotePool(keyA, zeroForOneA, amountIn);
const minAmountOut = lessSlippage(await quotePool(keyB, zeroForOneB, middle));

// Approve exactly this swap's amount, then swap.
const allowance = (await client.readContract({ address: tokenIn, abi: abis.token, functionName: "allowance", args: [actor(), contracts.escapeSwapRouter] })) as bigint;
const approve = allowance < amountIn;
if (approve) {
  await execute("approve", { address: tokenIn, abi: abis.token, functionName: "approve", args: [contracts.escapeSwapRouter, amountIn] });
}
// Without SEND=1 the approval was only simulated and changed nothing, so the
// swap is simulated as if it had landed.
const stateOverride = approve && !sending ? await assumeApproved(tokenIn, actor(), contracts.escapeSwapRouter, amountIn) : undefined;
if (stateOverride) console.log("swapExactInputTwoHop: simulated as if the approval had landed");
await execute("swapExactInputTwoHop", {
  address: contracts.escapeSwapRouter,
  abi: abis.router,
  functionName: "swapExactInputTwoHop",
  args: [keyA, zeroForOneA, keyB, zeroForOneB, amountIn, minAmountOut, await deadline()],
  stateOverride,
});
// #endregion key

console.log(`sells:     ${fmt(amountIn)} of ${tokenIn}`);
console.log(`receives:  at least ${fmt(minAmountOut)} of ${tokenOut}`);
