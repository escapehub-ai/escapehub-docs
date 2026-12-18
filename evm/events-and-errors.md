---
title: "Events and errors"
description: "What each EscapeHub contract emits on Base and Robinhood Chain, how to read a coin's history, and what the common errors mean."
---

The trades, creations and claims on EscapeHub's EVM contracts emit events, and their refusals
revert with custom errors. The [ABI files](./abi.md) decode both. Each contract's
[interface reference](./reference/token-factory.md) lists every event and error in its
published ABI, with its fields.

<Note>
The code is the EVM [integration kit](./quickstart.md#the-integration-kit). `read-events.ts`
only reads the chain. `decode-error.ts` decodes revert data you pass it and makes no network
call. Neither builds a transaction or needs a key.
</Note>

## Read a coin's history

```bash
NETWORK="base" TOKEN="0xCoinAddress" FROM_BLOCK="61000000" TO_BLOCK="61300000" npx tsx read-events.ts
```

Replace `0xCoinAddress` with the coin's address, and the two blocks with the range to read.
Without `FROM_BLOCK`, it reads the 50,000 blocks before `TO_BLOCK`, which defaults to the
newest block. It reads the range in windows of 50,000 blocks, the widest range Base's default
endpoint accepts in one `eth_getLogs` call.

It reads three sources and decodes each log with its contract's ABI: every event of the coin's
market, the factory's events that name the coin in their first indexed topic, and the fee
hook's `SwapWithFee` events that name the coin in their second indexed topic.

```ts title="read-events.ts (key lines)" examples/read-events.ts#key
// The market's own events, the factory's events that name the coin in their
// first indexed topic, and the hook's events that name it in their second.
const coinTopic = pad(token.toLowerCase() as Hex);
const sources = [
  { address: market, abi: abis.market, topics: [] as (Hex | null)[] },
  { address: contracts.tokenFactory, abi: abis.tokenFactory, topics: [null, coinTopic] },
  { address: contracts.escapeFeeHook, abi: abis.hook, topics: [null, null, coinTopic] },
];
for (let start = from; start <= to; start += window) {
  const end = start + window - 1n < to ? start + window - 1n : to;
  for (const source of sources) {
    const logs = await client.request({
      method: "eth_getLogs",
      params: [{ address: source.address, topics: source.topics, fromBlock: `0x${start.toString(16)}`, toBlock: `0x${end.toString(16)}` }],
    });
    for (const log of logs) {
      let decoded;
      try {
        decoded = decodeEventLog({ abi: source.abi, data: log.data, topics: log.topics as [Hex, ...Hex[]] });
      } catch {
        // Not one of the ABI's events: the market's proxy announces its beacon
        // once, with the standard BeaconUpgraded event.
        continue;
      }
      console.log(`block ${BigInt(log.blockNumber!)}  ${decoded.eventName}`, decoded.args);
      console.log(`  ${network.explorer}/tx/${log.transactionHash}`);
    }
  }
}
```

```ts examples/read-events.ts expandable
// Reads a coin's events over a block range and decodes them with the ABIs:
// its creation (TokenCreated, TokenFeeRouting, WhitelistSet), its curve
// trades (Buy, Sell), graduation (Bonded, Migrated), WhitelistOpened, and its
// pool trades (the hook's SwapWithFee).
// Usage: NETWORK="base" TOKEN="0x…" FROM_BLOCK="61000000" TO_BLOCK="61300000" npx tsx read-events.ts
// Without FROM_BLOCK it starts 50000 blocks before TO_BLOCK, which defaults to
// the newest block. It only reads.
import { type Hex, decodeEventLog, pad } from "viem";
import { abis, checkChain, client, contracts, envAddress, network, readCoin } from "./escapehub.ts";

await checkChain();
const token = envAddress("TOKEN");
const { market } = await readCoin(token);
const latest = await client.getBlockNumber();
const to = process.env.TO_BLOCK ? BigInt(process.env.TO_BLOCK) : latest;
const from = process.env.FROM_BLOCK ? BigInt(process.env.FROM_BLOCK) : to - 50_000n;
const window = 50_000n; // the widest range Base's public endpoint accepts

// #region key
// The market's own events, the factory's events that name the coin in their
// first indexed topic, and the hook's events that name it in their second.
const coinTopic = pad(token.toLowerCase() as Hex);
const sources = [
  { address: market, abi: abis.market, topics: [] as (Hex | null)[] },
  { address: contracts.tokenFactory, abi: abis.tokenFactory, topics: [null, coinTopic] },
  { address: contracts.escapeFeeHook, abi: abis.hook, topics: [null, null, coinTopic] },
];
for (let start = from; start <= to; start += window) {
  const end = start + window - 1n < to ? start + window - 1n : to;
  for (const source of sources) {
    const logs = await client.request({
      method: "eth_getLogs",
      params: [{ address: source.address, topics: source.topics, fromBlock: `0x${start.toString(16)}`, toBlock: `0x${end.toString(16)}` }],
    });
    for (const log of logs) {
      let decoded;
      try {
        decoded = decodeEventLog({ abi: source.abi, data: log.data, topics: log.topics as [Hex, ...Hex[]] });
      } catch {
        // Not one of the ABI's events: the market's proxy announces its beacon
        // once, with the standard BeaconUpgraded event.
        continue;
      }
      console.log(`block ${BigInt(log.blockNumber!)}  ${decoded.eventName}`, decoded.args);
      console.log(`  ${network.explorer}/tx/${log.transactionHash}`);
    }
  }
}
// #endregion key
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/examples/read-events.ts)

## Events

### TokenFactory

Its published functions, events and errors are in the [TokenFactory reference](./reference/token-factory.md).

| Event | When it fires |
|---|---|
| `TokenCreated(token, market, creator, name, symbol, metadataURI, virtualNativeOffset)` | Every coin creation, public launches included. `creator` is the coin's creator, also when someone else made the first purchase |
| `TokenFeeRouting(token, routing, feeDestination)` | Every coin creation: `0` Cashback, with the network's `Cashback` contract as destination, or `1` Sharing, with the coin's fee splitter |
| `WhitelistSet(token, creator, addresses, timestamp)` | A creation with a buy whitelist |

### BondingCurveMarket

Its published functions, events and errors are in the [BondingCurveMarket reference](./reference/bonding-curve-market.md).

| Event | When it fires |
|---|---|
| `Buy(token, buyer, ethInGross, ethInNet, protocolFee, creatorFee, tokensOut, newPrice, newRealEth, newRemaining, timestamp)` | Every curve buy, a creation's first purchase included |
| `Sell(token, seller, tokensIn, ethOutGross, ethOutNet, protocolFee, creatorFee, newPrice, newRealEth, newRemaining, timestamp)` | Every curve sale |
| `Bonded(token, totalEthCollected, finalPrice, priceMultiple, timestamp)` | The buy that completes the curve |
| `Migrated(token, poolId, tokensSeeded, ethSeeded, liquidityMinted, positionTokenId, sqrtPriceX96, finalCurvePrice, timestamp)` | The same transaction: the coin's pool was created and seeded |
| `WhitelistOpened(token, creator, timestamp)` | The creator opened a whitelisted coin to everyone |

Each market's proxy, and each Sharing coin's fee splitter's proxy, also emits the standard
`BeaconUpgraded` event once, when it is created, and each fee splitter emits OpenZeppelin's
`Initialized` when it is set up. Neither is in the ABIs; `read-events.ts` skips them.

### EscapeFeeHook

Its published functions, events and errors are in the [EscapeFeeHook reference](./reference/escape-fee-hook.md).

| Event | When it fires |
|---|---|
| `SwapWithFee(poolId, token, sender, inputAmount, feeAmount, protocolFee, creatorFee)` | Every swap in an EscapeHub pool, whichever router sent it. `sender` is the address that sent the swap to the pool: the router, for swaps the router sends |

### EscapeSwapRouter

Its published functions, events and errors are in the [EscapeSwapRouter reference](./reference/escape-swap-router.md).

| Event | When it fires |
|---|---|
| `Swap(poolId, sender, amountIn, amountOut, zeroForOne)` | A single-pool swap through the router: a buy with `swapExactInput`, or a sale with `transferAndCall`. `sender` is the trader |
| `TwoHopSwap(poolIdA, poolIdB, sender, amountIn, amountOut)` | A coin-to-coin swap with `swapExactInputTwoHop` |

### Cashback

Its published functions, events and errors are in the [Cashback reference](./reference/cashback.md).

| Event | When it fires |
|---|---|
| `CashbackCredited(user, amount, totalAccrued, totalClaimed)` | A trade of a Cashback coin credited its trader |
| `CashbackClaimed(user, amount, totalAccrued, totalClaimed)` | A user's cashback was paid |

### FeeSplitter

Its published functions, events and errors are in the [FeeSplitter reference](./reference/fee-splitter.md).

| Event | When it fires |
|---|---|
| `Accrued(amount, recipients, claimableAfter)` | The splitter received a creator fee and divided it |
| `Claimed(recipient, amount)` | A recipient's balance was paid, directly or through `ClaimRouter` |
| `AllocationsUpdated(recipients, bps)` | The recipients were set: at creation (the creator alone), and by each `updateAllocations` |
| `AllocationsFrozen()` | The owner froze the recipients for good |
| `OwnershipTransferred(previousOwner, newOwner)` | The owner was set: at creation (the creator), and by each `transferOwnership` |

## Errors

A script that builds a transaction names the custom error its refused call reverted with, for
example `Error: buy: NotWhitelisted()`. A refused pool quote is named the same way. The common
errors:

| Error | Contract | Meaning |
|---|---|---|
| `Slippage(received, minimum)` | Market | A curve trade would deliver less than its minimum |
| `Expired()` | Market, factory, router | The trade's deadline has passed |
| `NotWhitelisted()` | Market | The coin's whitelist is on, and the buyer is neither listed nor the creator |
| `NotCreator()` | Market | Only the coin's creator can open its whitelist |
| `WhitelistNotGated()` | Market | The coin's whitelist is not on, so there is nothing to open |
| `CurveBonded()` | Market | The coin has graduated: trade it in its pool |
| `DustTrade()` | Market | The trade is too small to receive anything |
| `ContractPaused()` | Factory, market | The global stop is set: no creation and no curve trade |
| `TradingPaused()` | Fee hook | The global stop is set: no pool swap or quote |
| `StagedPurchaseRequired()` | Factory | A public launch's first purchase was sent without ETH |
| `InvalidCreatorSignature()` | Factory | The signature is not the launch creator's over these exact details |
| `StagedTokenAlreadyCreated(token)` | Factory | Another first purchase created the coin first; nothing was bought |
| `InsufficientOutput(actual, minimum)` | Router | A pool swap would deliver less than its minimum |
| `Frozen()` | Fee splitter | The recipients are frozen: no change of recipients or owner |
| `NotOwner()` | Fee splitter | Only the splitter's owner can change it |
| `InvalidBpsSum()` | Fee splitter | The shares do not add up to 10,000 |
| `TooManyRecipients()` | Fee splitter | More than 10 recipients |
| `NothingToClaim()` | Cashback, fee splitter | The caller has nothing to claim |

A hook error inside a pool swap reaches you wrapped in Uniswap v4's own error, with the hook's
error data inside it. `decodeRevert` in the [shared code](./quickstart.md#shared-code) unwraps
it.

### Decode an error

`decode-error.ts` names the EscapeHub error behind a call's revert data:

```bash
NETWORK="base" DATA="0xRevertData" npx tsx decode-error.ts
```

Replace `0xRevertData` with the whole revert data as the node returned it: the 4-byte selector
followed by the error's arguments. An error without arguments decodes from its selector alone.

```ts examples/decode-error.ts
// Names the custom error behind a reverted call's data, with every EscapeHub
// ABI: Slippage(received, minimum), Expired(), NotWhitelisted(), … It reads
// nothing from the chain, but like every script here it needs NETWORK. The
// scripts that build a transaction already name the errors of their own calls
// this way (explain in escapehub.ts).
// Usage: NETWORK="base" DATA="0x…revert data" npx tsx decode-error.ts
import { type Hex } from "viem";
import { decodeRevert, env } from "./escapehub.ts";

// #region key
const data = env("DATA") as Hex;
console.log(decodeRevert(data) ?? `no EscapeHub error has the selector ${data.slice(0, 10)}`);
// #endregion key
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/examples/decode-error.ts)
