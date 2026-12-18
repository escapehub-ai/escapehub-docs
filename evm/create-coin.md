---
title: "Create a coin"
description: "Create a coin signed by its creator, with an optional whitelist and first buy, or as a public launch whose first purchase creates it."
---

The `TokenFactory` creates every coin together with its own bonding-curve market, in one
transaction. A coin is created in one of two ways:

| | Creator-signed | Public launch |
|---|---|---|
| Who sends the transaction | The creator | Whoever makes the first purchase |
| First purchase | Optional, in the same transaction | Required, in the same transaction |
| Buy whitelist | Optional, up to 80 addresses | None |
| Scripts | `create-coin.ts` | `sign-launch.ts`, then `first-purchase.ts` |

<Note>
The code is the EVM [integration kit](./quickstart.md#the-integration-kit). `create-coin.ts`
and `first-purchase.ts` build a transaction and simulate it, sending nothing. With `SEND=1`
and a `PRIVATE_KEY`, they send it once the simulation succeeds. `whitelist.ts` only reads,
unless `ACTION="open"` makes it build and simulate `openTrading()` the same way.
`sign-launch.ts` signs the launch with the creator's `PRIVATE_KEY` and sends nothing: it reads
the factory and writes the signed launch to a file.
</Note>

## Run it

<Tabs>
<Tab title="Creator-signed">

```bash
NETWORK="base" NAME="My Coin" SYMBOL="MYC" METADATA_URI="https://example.com/coin.json" WALLET="0xYourWalletAddress" npx tsx create-coin.ts
```

Replace the name, symbol and metadata link with your coin's, and `0xYourWalletAddress` with
the creator's wallet. Add any of these:

- `BUY_ETH="0.01"`: the creator's first purchase, in ETH, in the same transaction.
- `FEE_ROUTING="sharing"`: route the creator fee to Sharing instead of Cashback.
- `WHITELIST="0xFirstWallet,0xSecondWallet"`: only these wallets, and the creator, may buy
  until the creator opens trading.

The key lines: find the coin's address, quote the first purchase, then call one of the four
create functions.

```ts title="create-coin.ts (key lines)" examples/create-coin.ts#key
// 1. Find a nonce that gives the coin an address ending in E5C.
const { nonce, token } = await findCreatorNonce(creator, name, symbol);

// 2. Quote the first buy on the fresh curve, then allow the slippage.
const minTokensOut = buyEth
  ? lessSlippage((await client.readContract({ address: contracts.tokenFactory, abi: abis.tokenFactory, functionName: "quoteInitialBuy", args: [buyEth] })) as bigint)
  : 0n;

// 3. Create: four entry points, by first buy and whitelist.
const call = buyEth
  ? whitelist.length > 0
    ? { functionName: "createTokenAndBuyWithWhitelist", args: [name, symbol, metadataURI, buyEth, minTokensOut, feeRouting, whitelist, nonce], value: buyEth }
    : { functionName: "createTokenAndBuy", args: [name, symbol, metadataURI, buyEth, minTokensOut, feeRouting, nonce], value: buyEth }
  : whitelist.length > 0
    ? { functionName: "createTokenWithWhitelist", args: [name, symbol, metadataURI, feeRouting, whitelist, nonce] }
    : { functionName: "createToken", args: [name, symbol, metadataURI, feeRouting, nonce] };
const { receipt } = await execute(call.functionName, { address: contracts.tokenFactory, abi: abis.tokenFactory, ...call });
```

A simulation prints the address the coin will have:

```text
createToken: simulation succeeded
  (not sent: set SEND=1 and PRIVATE_KEY to send it)
coin address:   0x0f2aF7159c194c6E159CF1380F2C0469960edE5C
```

</Tab>
<Tab title="Public launch">

The creator signs the launch, for free and off chain:

```bash
NETWORK="base" PRIVATE_KEY="0xCreatorPrivateKey" NAME="My Coin" SYMBOL="MYC" METADATA_URI="https://example.com/coin.json" OUT="launch.json" npx tsx sign-launch.ts
```

Then anyone makes the first purchase, which creates the coin:

```bash
NETWORK="base" LAUNCH="launch.json" BUY_ETH="0.01" WALLET="0xBuyerWalletAddress" npx tsx first-purchase.ts
```

Replace `0xCreatorPrivateKey` with the creator's key (it only signs; nothing is sent), the
name, symbol and metadata link with the coin's, and `0xBuyerWalletAddress` with the first
buyer's wallet. Add `FEE_ROUTING="sharing"` to the first command for Sharing.

The key lines of the signature:

```ts title="sign-launch.ts (key lines)" examples/sign-launch.ts#key
// 1. The launch, with a nonce that gives the coin an address ending in E5C.
const launch = await findLaunchNonce({
  creator: creator.address,
  name: env("NAME"),
  symbol: env("SYMBOL"),
  metadataURI: env("METADATA_URI"),
  feeRouting: feeRoutingFromEnv(),
});
const { token, ...signed } = launch;

// 2. The creator's EIP-712 signature, in the factory's own domain.
const signature = await creator.signTypedData({
  domain: await launchDomain(),
  types: launchTypes,
  primaryType: "Launch",
  message: signed,
});

// 3. The factory computes the same address.
const computed = await client.readContract({ address: contracts.tokenFactory, abi: abis.tokenFactory, functionName: "computeStagedTokenAddress", args: [signed] });
if (computed !== token) throw new Error(`the factory computes ${String(computed)}, not ${token}`);
```

</Tab>
</Tabs>

## The coin's address

Every coin's address ends in `E5C`, with `E` and `C` in upper case in the checksummed address.
The factory deploys each coin with CREATE2, and the client chooses a nonce that gives the
address that ending:

- **Creator-signed:** the salt is `keccak256(abi.encode(creator, nonce))`, and
  `tokenInitCodeHash(name, symbol)` gives the init-code hash. The script tries nonces from 0
  until the CREATE2 address ends in `E5C` and holds no coin yet (`findCreatorNonce` in the
  [shared code](./quickstart.md#shared-code)). `computeTokenAddress(creator, name, symbol, nonce)`
  returns the same address.
- **Public launch:** the salt is the EIP-712 struct hash of the signed launch, so the address
  commits to every detail of it. `computeStagedTokenAddress(launch)` returns it
  (`findLaunchNonce`).

The factory refuses a nonce whose address does not end in upper-case `E5C`.

## Fee routing

The creator chooses where every trade's creator fee goes: Cashback (`0`), credited to each
trader, or Sharing (`1`), sent to the coin's own fee splitter. The choice is fixed for good.
The creation's `TokenFeeRouting` event names the destination: the network's `Cashback`
contract, or the coin's fee splitter. See [Creator fees and claims](./fees.md).

## The first purchase

The factory quotes a first purchase on the fresh curve with `quoteInitialBuy(buyAmountWei)`.
The script takes the quote less the slippage as `minTokensOut`, and sends the purchase amount
as the call's value:

| Function | First purchase | Whitelist |
|---|---|---|
| `createToken(name, symbol, metadataURI, feeRouting, nonce)` | No | No |
| `createTokenAndBuy(name, symbol, metadataURI, buyAmountWei, minTokensOut, feeRouting, nonce)` | Yes | No |
| `createTokenWithWhitelist(name, symbol, metadataURI, feeRouting, whitelist, nonce)` | No | Yes |
| `createTokenAndBuyWithWhitelist(name, symbol, metadataURI, buyAmountWei, minTokensOut, feeRouting, whitelist, nonce)` | Yes | Yes |

A first purchase that would receive less than `minTokensOut` reverts the whole creation.

## Whitelists

A creator can create a coin with a buy whitelist of up to 80 addresses. The list may not repeat
an address or name the creator, who can always buy. While the whitelist is on, anyone else's
curve buy is refused with `NotWhitelisted`.

The market's `whitelistMode()` reads the state, and `getWhitelist()` the list:

| `whitelistMode` | Meaning |
|---|---|
| `0` | No whitelist: anyone may buy |
| `1` | On: only the listed wallets and the creator may buy |
| `2` | Opened: anyone may buy |

The creator opens the coin to everyone with the market's `openTrading()`, which emits
`WhitelistOpened`. Opening is one-way. Anyone but the creator is refused with `NotCreator`,
and a coin whose whitelist is not on with `WhitelistNotGated`.

```bash
NETWORK="base" TOKEN="0xCoinAddress" npx tsx whitelist.ts
NETWORK="base" TOKEN="0xCoinAddress" ACTION="open" WALLET="0xCreatorWalletAddress" npx tsx whitelist.ts
```

Replace `0xCoinAddress` with the coin's address and `0xCreatorWalletAddress` with its
creator's wallet. The first command reads the whitelist. The second also simulates
`openTrading()`; add `SEND=1` and the creator's `PRIVATE_KEY` to send it.

```ts title="whitelist.ts (key lines)" examples/whitelist.ts#key
const mode = (await client.readContract({ address: market, abi: abis.market, functionName: "whitelistMode" })) as number;
const list = (await client.readContract({ address: market, abi: abis.market, functionName: "getWhitelist" })) as readonly string[];
console.log(`whitelist: ${["none: anyone may buy", "on: only the listed wallets and the creator may buy", "opened: anyone may buy"][mode]}`);
for (const wallet of list) console.log(`  ${wallet}`);

if (process.env.ACTION === "open") {
  // Only the coin's creator may open trading, and only while it is gated.
  await execute("openTrading", { address: market, abi: abis.market, functionName: "openTrading" });
}
```

## Public launches

<Steps>
<Step title="The creator signs">

The creator signs the EIP-712 typed data

```text
Launch(address creator,string name,string symbol,string metadataURI,uint8 feeRouting,bytes32 nonce)
```

in the factory's own domain, which the factory's `eip712Domain()` returns: the name
`EscapeHub`, version `1`, the network's chain id and the factory's address. Signing is free
and sends nothing. The factory's `hashLaunch(launch)` returns the digest the creator signs.

</Step>
<Step title="Anyone makes the first purchase">

`createStagedTokenAndBuy(launch, creatorSignature, minTokensOut, deadline)`, sent with ETH,
creates the coin and makes the first purchase in one transaction. The creator stays the coin's
creator: the market's creator and, for a Sharing coin, its fee splitter's first owner. Anyone
holding the signed launch can make the first purchase.

</Step>
</Steps>

A first purchase is required: a call without ETH reverts with `StagedPurchaseRequired`. A
signature that is not the launch creator's over these exact details reverts with
`InvalidCreatorSignature`. Of two first purchases racing for the same launch, one creates the
coin; the other reverts with `StagedTokenAlreadyCreated` and buys nothing:

```text
Error: createStagedTokenAndBuy: StagedTokenAlreadyCreated(0x3C9035cEd5D26dE52e525891dd73ccbD105BCE5C)
```

```ts title="first-purchase.ts (key lines)" examples/first-purchase.ts#key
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
```

## Events

A creation emits `TokenCreated` and `TokenFeeRouting` from the factory, and `WhitelistSet`
when it has a whitelist. A first purchase also emits the market's `Buy`. See
[Events and errors](./events-and-errors.md).

## Full scripts

```ts examples/create-coin.ts expandable
// Creates a coin, signed by its creator: with an optional first buy, and an
// optional buy whitelist.
// Usage: NETWORK="base" NAME="My Coin" SYMBOL="MYC" METADATA_URI="https://…/coin.json" WALLET="0x…" npx tsx create-coin.ts
// Optional: FEE_ROUTING=cashback|sharing (default cashback), BUY_ETH="0.01"
// (the creator's first buy), WHITELIST="0x…,0x…" (only these wallets may buy
// until the creator opens trading; the creator always may).
import { abis, actor, checkChain, client, contracts, env, envAddresses, envAmount, eventsOf, execute, feeRoutingFromEnv, findCreatorNonce, fmt, lessSlippage, network } from "./escapehub.ts";

await checkChain();
const name = env("NAME");
const symbol = env("SYMBOL");
const metadataURI = env("METADATA_URI");
const feeRouting = feeRoutingFromEnv();
const buyEth = envAmount("BUY_ETH");
const whitelist = envAddresses("WHITELIST");
const creator = actor();

// #region key
// 1. Find a nonce that gives the coin an address ending in E5C.
const { nonce, token } = await findCreatorNonce(creator, name, symbol);

// 2. Quote the first buy on the fresh curve, then allow the slippage.
const minTokensOut = buyEth
  ? lessSlippage((await client.readContract({ address: contracts.tokenFactory, abi: abis.tokenFactory, functionName: "quoteInitialBuy", args: [buyEth] })) as bigint)
  : 0n;

// 3. Create: four entry points, by first buy and whitelist.
const call = buyEth
  ? whitelist.length > 0
    ? { functionName: "createTokenAndBuyWithWhitelist", args: [name, symbol, metadataURI, buyEth, minTokensOut, feeRouting, whitelist, nonce], value: buyEth }
    : { functionName: "createTokenAndBuy", args: [name, symbol, metadataURI, buyEth, minTokensOut, feeRouting, nonce], value: buyEth }
  : whitelist.length > 0
    ? { functionName: "createTokenWithWhitelist", args: [name, symbol, metadataURI, feeRouting, whitelist, nonce] }
    : { functionName: "createToken", args: [name, symbol, metadataURI, feeRouting, nonce] };
const { receipt } = await execute(call.functionName, { address: contracts.tokenFactory, abi: abis.tokenFactory, ...call });
// #endregion key

console.log(`coin address:   ${token}`);
if (buyEth) console.log(`first buy:      ${fmt(buyEth)} ETH for at least ${fmt(minTokensOut)} ${symbol}`);
if (receipt) {
  for (const e of eventsOf(receipt)) {
    if (e.eventName === "TokenCreated") console.log(`market:         ${String(e.args.market)}`);
    if (e.eventName === "TokenFeeRouting") console.log(`fee routing:    ${e.args.routing === 0 ? "Cashback" : "Sharing"} to ${String(e.args.feeDestination)}`);
  }
  console.log(`explorer:       ${network.explorer}/token/${token}`);
}
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/examples/create-coin.ts)

```ts examples/whitelist.ts expandable
// A coin created with a buy whitelist: reads who may buy, and lets the
// creator open trading to everyone. Opening is one-way. ACTION="open"
// simulates openTrading; SEND=1 and the creator's PRIVATE_KEY send it.
// Usage: NETWORK="base" TOKEN="0x…" npx tsx whitelist.ts
//    or: NETWORK="base" TOKEN="0x…" ACTION="open" WALLET="0x…creator" npx tsx whitelist.ts
import { abis, checkChain, client, envAddress, execute, readCoin } from "./escapehub.ts";

await checkChain();
const token = envAddress("TOKEN");
const { market, state } = await readCoin(token);

// #region key
const mode = (await client.readContract({ address: market, abi: abis.market, functionName: "whitelistMode" })) as number;
const list = (await client.readContract({ address: market, abi: abis.market, functionName: "getWhitelist" })) as readonly string[];
console.log(`whitelist: ${["none: anyone may buy", "on: only the listed wallets and the creator may buy", "opened: anyone may buy"][mode]}`);
for (const wallet of list) console.log(`  ${wallet}`);

if (process.env.ACTION === "open") {
  // Only the coin's creator may open trading, and only while it is gated.
  await execute("openTrading", { address: market, abi: abis.market, functionName: "openTrading" });
}
// #endregion key

console.log(`creator:   ${state.creator}`);
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/examples/whitelist.ts)

```ts examples/sign-launch.ts expandable
// Step 1 of a staged launch: the creator signs the coin's details off chain,
// for free. Whoever makes the first purchase creates the coin (step 2,
// first-purchase.ts); the creator stays its creator. This sends nothing: it
// reads the factory, signs with PRIVATE_KEY and writes the signed launch to OUT.
// Usage: NETWORK="base" PRIVATE_KEY="0x…creator key" NAME="My Coin" SYMBOL="MYC" METADATA_URI="https://…/coin.json" OUT="launch.json" npx tsx sign-launch.ts
// Optional: FEE_ROUTING=cashback|sharing (default cashback).
import { writeFileSync } from "node:fs";
import { privateKeyToAccount } from "viem/accounts";
import { type Hex } from "viem";
import { abis, checkChain, client, contracts, env, feeRoutingFromEnv, findLaunchNonce, launchDomain, launchTypes } from "./escapehub.ts";

await checkChain();
const creator = privateKeyToAccount(env("PRIVATE_KEY") as Hex);

// #region key
// 1. The launch, with a nonce that gives the coin an address ending in E5C.
const launch = await findLaunchNonce({
  creator: creator.address,
  name: env("NAME"),
  symbol: env("SYMBOL"),
  metadataURI: env("METADATA_URI"),
  feeRouting: feeRoutingFromEnv(),
});
const { token, ...signed } = launch;

// 2. The creator's EIP-712 signature, in the factory's own domain.
const signature = await creator.signTypedData({
  domain: await launchDomain(),
  types: launchTypes,
  primaryType: "Launch",
  message: signed,
});

// 3. The factory computes the same address.
const computed = await client.readContract({ address: contracts.tokenFactory, abi: abis.tokenFactory, functionName: "computeStagedTokenAddress", args: [signed] });
if (computed !== token) throw new Error(`the factory computes ${String(computed)}, not ${token}`);
// #endregion key

writeFileSync(env("OUT"), JSON.stringify({ launch: signed, signature, token }, null, 2) + "\n");
console.log(`coin address: ${token} (not on chain until the first purchase)`);
console.log(`signed launch written to ${env("OUT")}`);
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/examples/sign-launch.ts)

```ts examples/first-purchase.ts expandable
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
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/examples/first-purchase.ts)
