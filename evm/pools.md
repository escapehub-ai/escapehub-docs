---
title: "Trade in the pool"
description: "Find a graduated coin's Uniswap v4 pool, quote a swap with the V4 Quoter, buy with ETH, sell with transferAndCall, and swap one coin for another."
---

A graduated coin trades in its Uniswap v4 pool: the coin against wrapped ETH, created and
seeded by the buy that graduated it, with EscapeHub's fee hook. `EscapeSwapRouter` is
EscapeHub's router for these pools. Every swap in the pool passes through the hook, whichever
router sends it.

<Note>
The code is the EVM [integration kit](./quickstart.md#the-integration-kit). Use a coin that has
graduated: a coin still on its curve has no pool yet. The scripts on this page build their
transactions and simulate them, sending nothing. With `SEND=1` and a `PRIVATE_KEY`, they send
each transaction once its simulation succeeds.
</Note>

## Run it

<Tabs>
<Tab title="Buy">

```bash
NETWORK="base" TOKEN="0xCoinAddress" ETH_IN="0.01" WALLET="0xYourWalletAddress" npx tsx pool-buy.ts
```

Replace `0xCoinAddress` with a graduated coin's address and `0xYourWalletAddress` with the
buyer's wallet. Set `TOKENS_OUT="1000000"` instead of `ETH_IN` for a target output: the
script spends the ETH whose quote reaches that many coins, and the swap receives at least that
many.

The key lines: build the pool key, quote the buy, then call the router's `swapExactInput` with
the ETH as the call's value.

```ts title="pool-buy.ts (key lines)" examples/pool-buy.ts#key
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
```

</Tab>
<Tab title="Sell">

```bash
NETWORK="base" TOKEN="0xCoinAddress" TOKENS_IN="1000000" WALLET="0xYourWalletAddress" npx tsx pool-sell.ts
```

Replace `0xCoinAddress` with a graduated coin's address and `0xYourWalletAddress` with the
seller's wallet. `TOKENS_IN="all"` sells the whole balance; set `ETH_OUT="0.001"` instead for
a target output: the script sells the coins whose quote reaches that much ETH, and the swap
receives at least that much.

The key lines: quote the sale, then push the coins to the router with `transferAndCall`, with
the swap in the call's data.

```ts title="pool-sell.ts (key lines)" examples/pool-sell.ts#key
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
```

</Tab>
</Tabs>

## The pool key

A Uniswap v4 pool is named by its pool key. Every graduated coin's pool has the same shape:

| Field | Value |
|---|---|
| `currency0`, `currency1` | The network's wrapped ETH and the coin, the lower address first |
| `fee` | The dynamic-fee flag, `0x800000` |
| `tickSpacing` | `60` |
| `hooks` | The network's `EscapeFeeHook` |

The pool's id is the `keccak256` of the ABI-encoded key, and it must equal the `lpPoolId` the
coin's market records (`getCurveState()`); `poolKey` in the
[shared code](./quickstart.md#shared-code) checks it. A swap's `zeroForOne` is true when
`currency0` goes in: buying the coin puts wrapped ETH in, selling it puts the coin in. The
wrapped ETH and hook addresses are on the [Base](./base.md) and
[Robinhood Chain](./robinhood.md) pages.

## Quote a swap

Quote with Uniswap's V4 Quoter, `quoteExactInputSingle`, which takes the pool key, the
direction, the exact input and empty hook data, and returns the output and a gas estimate. The
Quoter is not a view function: call it with `eth_call`. The fee hook charges its fees in
quotes too, so the Quoter's answer is net of every fee.

| Network | V4 Quoter |
|---|---|
| Base | `0xE1A6C5803e3c44368b171BD680c7D32dfc92CA47` |
| Robinhood Chain | `0x8dc178efb8111bb0973dd9d722ebeff267c98f94` |

## Fees

The hook sets each swap's LP fee, protocol fee and creator fee from a tier table keyed to the
coin's market cap, so a pool's rates change as its market cap moves between tiers. The hook's
`getCurrentFeeConfig(key)` returns a pool's current rates, in centi-basis points (1,000,000 is
100%), and where its creator fee goes. The creator fee follows the coin's routing: see
[Creator fees and claims](./fees.md).

<Note>
The current fee rates are on [escapehub.ai/fees](https://escapehub.ai/fees).
</Note>

## Buy

`swapExactInput(key, zeroForOne, amountIn, minAmountOut, deadline)` is payable: send the ETH,
and the router wraps it, swaps it and sends the coins to the caller.

The hook refuses exact-output swaps (`ExactOutputNotSupported`), so a buy for a target output
of coins is an exact-input swap too: the script searches for the smallest input whose quote
reaches the target, pads it by the slippage, and keeps the target itself as `minAmountOut`.

```ts examples/pool-buy.ts expandable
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
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/examples/pool-buy.ts)

## Sell

A sale needs no approval: the coin's `transferAndCall` pushes the coins to the router with the
swap in the data, and the router pays native ETH to the seller. The data is the version byte
`0x01`, then the 4-byte tag `bytes4(keccak256("ERC1363_SINGLE_HOP"))`, then:

```text
abi.encode(PoolKey key, bool zeroForOne, uint256 minAmountOut, uint256 deadline, bool unwrap)
```

with `unwrap` set to `true` to receive native ETH.

```ts examples/pool-sell.ts expandable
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
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/examples/pool-sell.ts)

## Coin to coin

`swapExactInputTwoHop(keyA, zeroForOneA, keyB, zeroForOneB, amountIn, minAmountOut, deadline)`
sells one graduated coin for wrapped ETH in its pool and buys another with it, in one
transaction. It is the one swap that needs an approval: approve the router for exactly
`amountIn` of the coin you sell, and the router takes it with `transferFrom`.

```bash
NETWORK="base" TOKEN_IN="0xCoinYouSell" TOKEN_OUT="0xCoinYouBuy" AMOUNT_IN="1000000" WALLET="0xYourWalletAddress" npx tsx pool-swap.ts
```

Replace the two coin addresses with two graduated coins and `0xYourWalletAddress` with your
wallet. `AMOUNT_IN` is the number of coins you sell. The script quotes the first hop, then the
second with the first hop's output.

The script approves only when the router's allowance is below `AMOUNT_IN`. Without `SEND=1`
the approval is only simulated, so it changes nothing on chain. The script then simulates the
swap as if the approval had landed: an `eth_call` state override sets the coin's allowance for
that one simulation, and is read back first. With `SEND=1` the approval is sent and mined
before the swap, and no override is used.

```ts title="pool-swap.ts (key lines)" examples/pool-swap.ts#key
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
```

```ts examples/pool-swap.ts expandable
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
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/examples/pool-swap.ts)

## Refusals

The router refuses a swap below its minimum with `InsufficientOutput(actual, minimum)` and a
swap after its deadline with `Expired`. While the [global stop](./guide.md#the-global-stop) is
set, the hook refuses every swap, quotes included, with `TradingPaused`. See
[Events and errors](./events-and-errors.md).
