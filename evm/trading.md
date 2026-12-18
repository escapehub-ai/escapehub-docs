---
title: "Trade on the bonding curve"
description: "Read a coin's market, quote a trade with the market's own views, buy with ETH, sell with transferAndCall, and graduate the coin."
---

Until it graduates, a coin trades against its own `BondingCurveMarket`. The factory's
`tokenToMarket(coin)` returns a coin's market. Read the market, quote a trade with the market's
own views, then buy or sell for an exact input or a target output.

<Note>
The code is the EVM [integration kit](./quickstart.md#the-integration-kit). `read-coin.ts` only
reads. `curve-buy.ts`, `curve-sell.ts` and `graduate.ts` build a transaction and simulate it,
sending nothing. The simulation runs as the account of `PRIVATE_KEY` when one is set, otherwise
as `WALLET`. With
`SEND=1` and a `PRIVATE_KEY`, they send the transaction once its simulation succeeds.
</Note>

## Run it

<Tabs>
<Tab title="Buy">

```bash
NETWORK="base" TOKEN="0xCoinAddress" ETH_IN="0.01" WALLET="0xYourWalletAddress" npx tsx curve-buy.ts
```

Replace `0xCoinAddress` with the coin's address and `0xYourWalletAddress` with the buyer's
wallet. `ETH_IN` spends an exact amount of ETH; set `TOKENS_OUT="1000000"` instead for a
target output: the script spends the ETH whose quote reaches that many coins, and the buy
receives at least that many.

The key lines: quote the buy, then call `buy` with the ETH as the call's value, the minimum
coins to receive and a deadline.

```ts title="curve-buy.ts (key lines)" examples/curve-buy.ts#key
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
```

The [whole script](#buy) also checks that the coin is still on its curve.

</Tab>
<Tab title="Sell">

```bash
NETWORK="base" TOKEN="0xCoinAddress" TOKENS_IN="1000000" WALLET="0xYourWalletAddress" npx tsx curve-sell.ts
```

Replace `0xCoinAddress` with the coin's address and `0xYourWalletAddress` with the seller's
wallet. `TOKENS_IN` sells an exact number of coins (`TOKENS_IN="all"` sells the whole
balance); set `ETH_OUT="0.001"` instead for a target output: the script sells the coins
whose quote reaches that much ETH, and the sale receives at least that much.

The key lines: quote the sell, then push the coins to the market with `transferAndCall`, with
the minimum ETH to receive and a deadline in the call's data.

```ts title="curve-sell.ts (key lines)" examples/curve-sell.ts#key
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
```

The [whole script](#sell) also checks the seller's balance.

</Tab>
</Tabs>

## Read a coin

```bash
NETWORK="base" TOKEN="0xCoinAddress" npx tsx read-coin.ts
```

It prints the coin's market, creator, fee routing, curve fees and whitelist, then how much of
the curve has sold and the ETH collected, or, once the coin has graduated, its pool and a
price.

```ts examples/read-coin.ts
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
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/examples/read-coin.ts)

The market's `getCurveState()` returns:

| Field | Meaning |
|---|---|
| `virtualNativeOffset`, `virtualTokenOffset` | The curve's virtual reserves, which set the price |
| `initialSellable` | The coins the curve started with for sale |
| `remainingSellable` | The coins still for sale. The buy that takes the last of them graduates the coin |
| `reservedForLP` | The coins held back to seed the coin's pool |
| `realEthCollected` | The ETH the curve has collected, after fees |
| `bonded` | True once the coin has graduated |
| `token`, `creator` | The coin and its creator |
| `feeRouting`, `feeDestination` | `0` Cashback, with the network's `Cashback` contract as destination; `1` Sharing, with the coin's fee splitter |
| `lpPoolId` | The id of the coin's Uniswap v4 pool, once it has graduated |

`bondingFeeBps()` returns the market's fee rates, and `whitelistMode()` its whitelist state
(see [Whitelists](./create-coin.md#whitelists)).

## Quote a trade

The market quotes both directions with its own views, net of fees:

- `getBuyQuote(ethIn)` returns `(tokensOut, protocolFee, creatorFee)`: the coins a buy of
  `ethIn` receives.
- `getSellQuote(tokensIn)` returns `(ethOut, protocolFee, creatorFee)`: the ETH a sale of
  `tokensIn` receives.

Each curve trade pays a protocol fee and a creator fee out of its ETH. The current rates are on
EscapeHub's [Fees page](https://escapehub.ai/fees); a market's `bondingFeeBps()` returns its own.

<Info>
Set your minimum from the quote and your slippage tolerance. The market enforces it on every
trade, including the buy that graduates the coin, and refuses a trade below it with
`Slippage(received, minimum)` and a trade after its deadline with `Expired`.
</Info>

## Buy

`buy(minTokensOut, deadline)` is payable: the ETH sent is the purchase, and the coins go to
the caller.

- **Exact ETH in.** Send the ETH and take the quote less the slippage as `minTokensOut`.
- **Target output.** The market only takes an exact amount of ETH, so the script searches for
  the smallest ETH whose quote reaches the target (doubling, then bisection), pads it by the
  slippage, and keeps the target itself as `minTokensOut`. A curve buy that does not complete
  the curve spends all the ETH it sends, so it can receive a little more than the target.

While a coin's whitelist is on, anyone but the listed wallets and the creator is refused with
`NotWhitelisted`. A buy too small to receive any coin is refused with `DustTrade`.

```ts examples/curve-buy.ts expandable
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
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/examples/curve-buy.ts)

## Sell

A sale needs no approval. The coin's ERC-1363 `transferAndCall` pushes the coins to the market
in the same transaction as the sale:

```text
transferAndCall(market, amount, abi.encode(minEthOut, deadline))
```

The market pays the ETH to the seller. The market only sells an exact number of coins, so for a
target output of ETH the script searches for the fewest coins whose quote reaches the target,
pads them by the slippage, and keeps the target itself as `minEthOut`.

```ts examples/curve-sell.ts expandable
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
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/examples/curve-sell.ts)

## Graduation

The buy that takes the last coins for sale completes the curve. In the same transaction the
market:

- emits `Bonded`, and `Migrated` with the new pool's id;
- creates the coin's Uniswap v4 pool: wrapped ETH and the coin, the dynamic-fee flag, tick
  spacing 60 and EscapeHub's fee hook (see [the pool key](./pools.md#the-pool-key));
- seeds the pool with the ETH it collected and the coins held back for it;
- sends the liquidity position to `0x000000000000000000000000000000000000dEaD`, so the
  liquidity is locked for good.

Any ETH beyond what completes the curve is refunded to the buyer. There is no graduation fee
and no separate step.

```bash
NETWORK="base" TOKEN="0xCoinAddress" WALLET="0xYourWalletAddress" npx tsx graduate.ts
```

Replace `0xCoinAddress` with a coin still on its curve and `0xYourWalletAddress` with the
buyer's wallet. The script finds what it costs to complete the curve now, simulates that buy and
prints the cost. With `SEND=1` and a `PRIVATE_KEY`, it sends the buy.

```ts title="graduate.ts (key lines)" examples/graduate.ts#key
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
```

<Warning>
Graduation runs inside the buy, so give it a generous gas limit: the script sets 3,000,000.
With too little gas the buy reverts with `InsufficientGasForMigration`.
</Warning>

```ts examples/graduate.ts expandable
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
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/examples/graduate.ts)

## After graduation

Once `bonded` is true, the market refuses curve trades with `CurveBonded`, and the coin trades
in its pool: see [Trade in the pool](./pools.md).
