---
title: "Trading on the bonding curve"
description: "Read a coin's curve, quote a trade with the program's own math, build a buy or a sell, and graduate a coin."
---

Until it graduates, a coin trades against its bonding curve with Escape Curve's `buy` and
`sell`. Read a coin's curve, quote a trade the way the program computes it, and build a buy, a
sell and the buy that graduates a coin.

<Note>
The code is the [example project](../getting-started.md#the-examples): set it up first. It runs
on the network `SOLANA_NETWORK` names. `read-coin.ts` reads the chain and builds no
transaction. `curve-buy.ts`, `curve-sell.ts` and `graduate.ts` build a transaction and simulate
it without a signature, so they need no key and send nothing. With `SEND=1` and `KEYPAIR` they
sign and send it once the simulation succeeds
([Send a transaction](../getting-started.md#send-a-transaction)).
</Note>

## Run it

<Tabs>
<Tab title="Buy">

<CodeGroup>

```bash title="Exact SOL in"
MINT="YourCoinMint…hub" TRADER="YourWalletAddress" LAMPORTS="10000000" npx tsx curve-buy.ts
```

```bash title="Target coins out"
MINT="YourCoinMint…hub" TRADER="YourWalletAddress" TOKENS_OUT="1000000000000" npx tsx curve-buy.ts
```

</CodeGroup>

Replace `YourCoinMint…hub` with the coin's mint and `YourWalletAddress` with the buyer's
wallet. `LAMPORTS` is the SOL to spend; `TOKENS_OUT` is a target output, the least coins to
receive, in base units: the curve only takes an exact amount of SOL, so the script spends the
SOL whose quote reaches it.

The key lines: work out the SOL to spend and the minimum coins to receive, then call `buy`.

```ts title="curve-buy.ts (key lines)" examples/curve-buy.ts#key
let solIn: bigint;
let minTokensOut: bigint;
if (process.env.TOKENS_OUT) {
  // Target output: the curve only takes an exact amount of SOL, so spend the
  // smallest SOL whose quote reaches TOKENS_OUT, padded by the slippage, with
  // TOKENS_OUT itself as the minimum to receive.
  const target = BigInt(process.env.TOKENS_OUT);
  let low = 0n;
  let high = 1_000_000n;
  while (quoteBuy(state, high).tokensOut < target) {
    if (quoteBuy(state, high).completesCurve) throw new Error("fewer coins than that are left on the curve");
    high *= 2n;
  }
  while (low + 1n < high) {
    const mid = (low + high) / 2n;
    if (quoteBuy(state, mid).tokensOut >= target) high = mid;
    else low = mid;
  }
  solIn = (high * BigInt(10_000 + slippageBps) + 9_999n) / 10_000n;
  minTokensOut = target;
} else {
  solIn = BigInt(env("LAMPORTS"));
  minTokensOut = withSlippage(quoteBuy(state, solIn).tokensOut, slippageBps);
}
const quote = quoteBuy(state, solIn);
console.log(`quote: ${quote.tokensOut} base units for ${solIn} lamports${quote.completesCurve ? ", completes the curve" : ""}`);

const buy = await curve.methods
  .buy({ solAmount: new BN(solIn.toString()), minTokensOut: new BN(minTokensOut.toString()) })
  .accountsStrict(await buyAccounts(mint, buyer, routing, state.whitelistMode === WHITELIST_GATED))
  .instruction();
```

The [whole script](#buy) also creates the buyer's token account and simulates the transaction.

</Tab>
<Tab title="Sell">

<CodeGroup>

```bash title="Exact coins in"
MINT="YourCoinMint…hub" TRADER="YourWalletAddress" TOKENS="500000000000" npx tsx curve-sell.ts
```

```bash title="Target SOL out"
MINT="YourCoinMint…hub" TRADER="YourWalletAddress" LAMPORTS_OUT="10000000" npx tsx curve-sell.ts
```

</CodeGroup>

Replace `YourCoinMint…hub` with the coin's mint and `YourWalletAddress` with a wallet holding
the coin. `TOKENS` is the coins to sell, in base units; `LAMPORTS_OUT` is a target output, the
least SOL to receive: the script sells the coins whose quote reaches it.
Without either, the script sells a tenth of the trader's balance.

The key lines: work out the coins to sell and the minimum SOL to receive, then call `sell`.

```ts title="curve-sell.ts (key lines)" examples/curve-sell.ts#key
let tokensIn: bigint;
let minSolOut: bigint;
if (process.env.LAMPORTS_OUT) {
  // Target output: the curve only sells an exact number of coins, so sell the
  // fewest coins whose quote reaches LAMPORTS_OUT, padded by the slippage,
  // with LAMPORTS_OUT itself as the minimum to receive.
  const target = BigInt(process.env.LAMPORTS_OUT);
  if (quoteSell(state, balance).solOut < target) throw new Error("the trader's whole balance sells for less than that");
  let low = 0n;
  let high = balance;
  while (low + 1n < high) {
    const mid = (low + high) / 2n;
    if (quoteSell(state, mid).solOut >= target) high = mid;
    else low = mid;
  }
  tokensIn = (high * BigInt(10_000 + slippageBps) + 9_999n) / 10_000n;
  if (tokensIn > balance) tokensIn = balance;
  minSolOut = target;
} else {
  tokensIn = process.env.TOKENS ? BigInt(process.env.TOKENS) : balance / 10n;
  minSolOut = withSlippage(quoteSell(state, tokensIn).solOut, slippageBps);
}
if (tokensIn <= 0n || tokensIn > balance) throw new Error(`the trader holds ${balance} base units`);
console.log(`quote: ${quoteSell(state, tokensIn).solOut} lamports for ${tokensIn} base units (at least ${minSolOut})`);

const sell = await curve.methods
  .sell({
    tokenAmount: new BN(tokensIn.toString()),
    minSolOut: new BN(minSolOut.toString()),
  })
```

The [whole script](#sell) also derives the accounts and simulates the transaction.

</Tab>
</Tabs>

To send either trade, add `SEND=1` and the trader's `KEYPAIR` in place of `TRADER`.

## Read a coin

A coin's curve is the `BondingCurve` account at `["bonding-curve", mint]` under Escape Curve.

```ts examples/read-coin.ts
// Reads a coin: its bonding curve, its price, and its pool once it graduates.
// Reads only: it builds no transaction.
// Usage: MINT=<coin mint> npx tsx read-coin.ts
import { PublicKey } from "@solana/web3.js";
import { TOKEN_2022_PROGRAM_ID, getMint } from "@solana/spl-token";
import { big, checkNetwork, connection, env, readCoin, readPool } from "./escapehub.ts";

await checkNetwork();
const mint = new PublicKey(env("MINT"));
const { address, state } = await readCoin(mint);
const { decimals } = await getMint(connection, mint, "confirmed", TOKEN_2022_PROGRAM_ID);
const solPerCoin = (lamports: bigint, baseUnits: bigint) =>
  (Number(lamports) / 1e9) / (Number(baseUnits) / 10 ** decimals);

console.log(`bonding curve:   ${address.toBase58()}`);
console.log(`creator:         ${state.creator.toBase58()}`);
console.log(`fee rates:       protocol ${state.protocolFeeBps} bps, creator ${state.creatorFeeBps} bps`);
console.log(`whitelist mode:  ${state.whitelistMode}`);

if (!state.isGraduated) {
  console.log(`tokens left:     ${big(state.tokenReserve)} base units (${decimals} decimals)`);
  console.log(`SOL held:        ${big(state.solReserve)} lamports`);
  console.log(`price:           ${solPerCoin(big(state.virtualSolReserve), big(state.virtualTokenReserve))} SOL per coin`);
} else {
  const pool = await readPool(mint);
  console.log(`graduated:       trades in pool ${pool.address.toBase58()}`);
  console.log(`pool reserves:   ${pool.quoteReserve} lamports, ${pool.baseReserve} base units`);
  console.log(`fee tier:        LP ${pool.tier.lpFeeCbps}, protocol ${pool.tier.protocolFeeCbps}, creator ${pool.tier.creatorFeeCbps} (centi-bps)`);
  console.log(`price:           ${solPerCoin(pool.quoteReserve, pool.baseReserve)} SOL per coin`);
}
```

| Field | Meaning |
|---|---|
| `virtualSolReserve`, `virtualTokenReserve` | The curve's constant-product reserves, in lamports and in the coin's base units. They set the price. |
| `solReserve` | The SOL the curve holds, in lamports. |
| `tokenReserve` | The tokens left to sell. The buy that takes the last of them graduates the coin. |
| `isGraduated` | True once the coin trades in its EscapeSwap pool. |
| `protocolFeeBps`, `creatorFeeBps` | The coin's fee rates, in basis points of each trade. |
| `whitelistMode` | `0` open to everyone; `1` only the addresses on the coin's whitelist and the coin's creator can buy; `2` opened to everyone after a whitelist. |
| `creator` | The coin's creator. |

The price of one whole coin is `virtualSolReserve / virtualTokenReserve`, scaled by the SOL
and coin decimals. A coin's decimals are its mint's.

## Quote a trade

The program uses integer math throughout, and the quotes in the shared setup (`quoteBuy`,
`quoteSell`) compute exactly what it computes. Fees are taken per leg, each rounded down:
`floor(amount × bps / 10000)` for the protocol leg and for the creator leg.

- **Buy, exact SOL in.** Both fee legs come off the SOL first, leaving `net`. With
  `k = vSol × vToken`, the curve's new token reserve is `floor(k / (vSol + net))`, plus 1
  when that is below `vToken`, and the buyer receives the difference. A buy that would take
  more than `tokenReserve` takes exactly `tokenReserve` and graduates the coin; it is charged
  only the SOL those tokens cost, with its fees, and the rest is never debited.
- **Sell, exact tokens in.** The curve pays `gross = vSol − floor(k / (vToken + tokensIn))`,
  capped at `solReserve`, and the seller receives `gross` minus the two fee legs taken on
  `gross`.

<Info>
Set your minimum from the quote and your slippage tolerance (`withSlippage`). The program
enforces it on every trade, including a buy that graduates the coin, and refuses a trade
below it with `SlippageExceeded`.
</Info>

## Target output

The curve takes only an exact input: `buy` takes the SOL to spend and `sell` the coins to
sell. To aim at an output instead, the scripts search the quote for the input that reaches it,
then pad that input by the slippage tolerance and keep the target itself as the minimum:

<Tabs>
<Tab title="Buy for coins">

With `TOKENS_OUT`, `curve-buy.ts` finds the smallest SOL whose quote gives at least
`TOKENS_OUT` coins and spends it plus the slippage, with `min_tokens_out` set to `TOKENS_OUT`.
You receive at least `TOKENS_OUT`; the SOL added for slippage buys a little more. If fewer coins
than that are left on the curve, the script stops.

</Tab>
<Tab title="Sell for SOL">

With `LAMPORTS_OUT`, `curve-sell.ts` finds the fewest coins whose quote gives at least
`LAMPORTS_OUT` lamports and sells them plus the slippage, capped at the trader's balance, with
`min_sol_out` set to `LAMPORTS_OUT`. You receive at least `LAMPORTS_OUT`.

</Tab>
</Tabs>

If the curve moves past your slippage before the trade lands, the program refuses it with
`SlippageExceeded` and nothing changes.

## Accounts a trade needs

Besides the fixed accounts on [Programs and addresses](./programs.md), a trade derives these:

| Account | How to find it |
|---|---|
| `bonding_curve` | PDA `["bonding-curve", mint]` under Escape Curve |
| `curve_vault` | PDA `["curve-vault", mint]` under Escape Curve |
| `token_vault` | The Token-2022 associated token account of `bonding_curve` for the coin |
| `buyer_token_account`, `seller_token_account` | The trader's Token-2022 associated token account for the coin |
| `routing_config` | PDA `["routing_config", mint]` under Escape Fee |
| `creator_fee_destination` | From the coin's `RoutingConfig`: for Cashback, the trader's PDA `["user_cashback", trader]` under Escape Fee; for Sharing, the coin's PDA `["fee-vault", mint]` under Escape Fee |
| `fee_recipient` | One of Escape Curve's `GlobalConfig.protocolTreasuries` that holds at least its rent-exempt minimum |
| `whitelist` | While `whitelistMode` is `1`, the PDA `["whitelist", mint]` under Escape Curve; otherwise Escape Curve's own program id, which is how an absent optional account is passed |

A buy also passes the accounts of the coin's future pool, which a graduating buy creates.
Every buy passes them, whether or not it completes the curve:

| Account | How to find it |
|---|---|
| `pool_state` | PDA `["pool", escape_swap_global_config, mint]` under EscapeSwap |
| `lp_mint` | PDA `["pool_lp_mint", pool_state]` under EscapeSwap |
| `curve_lp_token` | The Token-2022 associated token account of `bonding_curve` for `lp_mint` |
| `base_vault` | PDA `["pool_vault", pool_state, mint]` under EscapeSwap |
| `quote_vault` | PDA `["pool_vault", pool_state, wrapped SOL mint]` under EscapeSwap |

## Buy

A buy is two instructions: create the buyer's Token-2022 token account if it does not exist,
then `buy` with the SOL to spend and the minimum tokens to receive.

```ts examples/curve-buy.ts expandable
// Buys a coin on its bonding curve: for an exact amount of SOL (LAMPORTS), or
// for a target output of at least TOKENS_OUT coins (in base units). A buy
// that takes the last coins on sale graduates the coin in the same
// instruction. Simulates by default; SEND=1 with KEYPAIR signs and sends it
// once the simulation succeeds.
// Usage: MINT=<coin mint> TRADER=<wallet> LAMPORTS=<SOL in, in lamports> npx tsx curve-buy.ts
//    or: MINT=<coin mint> TRADER=<wallet> TOKENS_OUT=<coins, base units> npx tsx curve-buy.ts
// Optional: SLIPPAGE_BPS (default 100 = 1%).
import { ComputeBudgetProgram, PublicKey } from "@solana/web3.js";
import { TOKEN_2022_PROGRAM_ID, createAssociatedTokenAccountIdempotentInstruction } from "@solana/spl-token";
import {
  BN, WHITELIST_GATED, ata, buyAccounts, checkNetwork, curve, env, quoteBuy, readCoin, routingOf, run, wallet, withSlippage,
} from "./escapehub.ts";

await checkNetwork();
const mint = new PublicKey(env("MINT"));
const buyer = wallet();
const slippageBps = Number(process.env.SLIPPAGE_BPS ?? "100");

const { state } = await readCoin(mint);
if (state.isGraduated) throw new Error("this coin has graduated: buy it in its pool (pool-buy.ts)");
const routing = await routingOf(mint);

// #region key
let solIn: bigint;
let minTokensOut: bigint;
if (process.env.TOKENS_OUT) {
  // Target output: the curve only takes an exact amount of SOL, so spend the
  // smallest SOL whose quote reaches TOKENS_OUT, padded by the slippage, with
  // TOKENS_OUT itself as the minimum to receive.
  const target = BigInt(process.env.TOKENS_OUT);
  let low = 0n;
  let high = 1_000_000n;
  while (quoteBuy(state, high).tokensOut < target) {
    if (quoteBuy(state, high).completesCurve) throw new Error("fewer coins than that are left on the curve");
    high *= 2n;
  }
  while (low + 1n < high) {
    const mid = (low + high) / 2n;
    if (quoteBuy(state, mid).tokensOut >= target) high = mid;
    else low = mid;
  }
  solIn = (high * BigInt(10_000 + slippageBps) + 9_999n) / 10_000n;
  minTokensOut = target;
} else {
  solIn = BigInt(env("LAMPORTS"));
  minTokensOut = withSlippage(quoteBuy(state, solIn).tokensOut, slippageBps);
}
const quote = quoteBuy(state, solIn);
console.log(`quote: ${quote.tokensOut} base units for ${solIn} lamports${quote.completesCurve ? ", completes the curve" : ""}`);

const buy = await curve.methods
  .buy({ solAmount: new BN(solIn.toString()), minTokensOut: new BN(minTokensOut.toString()) })
  .accountsStrict(await buyAccounts(mint, buyer, routing, state.whitelistMode === WHITELIST_GATED))
  .instruction();
// #endregion key

await run(buyer, [
  ComputeBudgetProgram.setComputeUnitLimit({ units: quote.completesCurve ? 420_000 : 200_000 }),
  createAssociatedTokenAccountIdempotentInstruction(buyer, ata(buyer, mint), buyer, mint, TOKEN_2022_PROGRAM_ID),
  buy,
]);
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/solana/examples/curve-buy.ts)

- **Compute.** A buy that completes the curve also creates and seeds the pool, so it needs a
  larger compute budget: the example sets 420,000 units for it and 200,000 otherwise. Add a
  priority fee as you would for any Solana transaction.
- **Size.** The example builds a v0 transaction that loads the network's address lookup table
  ([Programs and addresses](./programs.md#networks)), which keeps a buy well under the size
  limit.
- **Whitelisted coins.** While `whitelistMode` is `1`, anyone but the listed addresses and the
  creator is refused with `NotWhitelisted`. See [Whitelists](./create-coin.md#whitelists).

## Sell

A sell is one instruction, `sell`, with the tokens to sell and the minimum SOL to receive. It
names the curve accounts of a buy and none of the pool's.

```ts examples/curve-sell.ts expandable
// Sells a coin back to its bonding curve: an exact number of coins (TOKENS),
// or the coins for a target output of at least LAMPORTS_OUT. Simulates by
// default; SEND=1 with KEYPAIR signs and sends it once the simulation succeeds.
// Usage: MINT=<coin mint> TRADER=<wallet holding the coin> [TOKENS=<base units>] npx tsx curve-sell.ts
//    or: MINT=<coin mint> TRADER=<wallet> LAMPORTS_OUT=<SOL to receive, in lamports> npx tsx curve-sell.ts
// Without either it sells a tenth of the trader's balance.
import { ComputeBudgetProgram, PublicKey, SystemProgram } from "@solana/web3.js";
import { TOKEN_2022_PROGRAM_ID } from "@solana/spl-token";
import {
  BN, CURVE, FEE, ata, checkNetwork, connection, creatorFeeDestination, curve, env, feeRecipient, pda,
  quoteSell, readCoin, run, wallet, withSlippage,
} from "./escapehub.ts";

await checkNetwork();
const mint = new PublicKey(env("MINT"));
const seller = wallet();
const slippageBps = Number(process.env.SLIPPAGE_BPS ?? "100");

const { address: bondingCurve, state } = await readCoin(mint);
if (state.isGraduated) throw new Error("this coin has graduated: sell it in its pool (pool-sell.ts)");
const sellerTokenAccount = ata(seller, mint);
const balance = BigInt((await connection.getTokenAccountBalance(sellerTokenAccount)).value.amount);
// #region key
let tokensIn: bigint;
let minSolOut: bigint;
if (process.env.LAMPORTS_OUT) {
  // Target output: the curve only sells an exact number of coins, so sell the
  // fewest coins whose quote reaches LAMPORTS_OUT, padded by the slippage,
  // with LAMPORTS_OUT itself as the minimum to receive.
  const target = BigInt(process.env.LAMPORTS_OUT);
  if (quoteSell(state, balance).solOut < target) throw new Error("the trader's whole balance sells for less than that");
  let low = 0n;
  let high = balance;
  while (low + 1n < high) {
    const mid = (low + high) / 2n;
    if (quoteSell(state, mid).solOut >= target) high = mid;
    else low = mid;
  }
  tokensIn = (high * BigInt(10_000 + slippageBps) + 9_999n) / 10_000n;
  if (tokensIn > balance) tokensIn = balance;
  minSolOut = target;
} else {
  tokensIn = process.env.TOKENS ? BigInt(process.env.TOKENS) : balance / 10n;
  minSolOut = withSlippage(quoteSell(state, tokensIn).solOut, slippageBps);
}
if (tokensIn <= 0n || tokensIn > balance) throw new Error(`the trader holds ${balance} base units`);
console.log(`quote: ${quoteSell(state, tokensIn).solOut} lamports for ${tokensIn} base units (at least ${minSolOut})`);

const sell = await curve.methods
  .sell({
    tokenAmount: new BN(tokensIn.toString()),
    minSolOut: new BN(minSolOut.toString()),
  })
// #endregion key
  .accountsStrict({
    globalConfig: pda([Buffer.from("curve_config")], CURVE),
    bondingCurve,
    curveVault: pda([Buffer.from("curve-vault"), mint.toBuffer()], CURVE),
    tokenVault: ata(bondingCurve, mint),
    sellerTokenAccount,
    seller,
    tokenMint: mint,
    feeRecipient: await feeRecipient(),
    feeProgram: FEE,
    feeRouterConfig: pda([Buffer.from("fee_router")], FEE),
    cpiAuthority: pda([Buffer.from("cpi_authority")], CURVE),
    routingConfig: pda([Buffer.from("routing_config"), mint.toBuffer()], FEE),
    creatorFeeDestination: await creatorFeeDestination(mint, seller),
    token2022Program: TOKEN_2022_PROGRAM_ID,
    systemProgram: SystemProgram.programId,
    feeEventAuthority: pda([Buffer.from("__event_authority")], FEE),
    eventAuthority: pda([Buffer.from("__event_authority")], CURVE),
    program: CURVE,
  })
  .instruction();

await run(seller, [ComputeBudgetProgram.setComputeUnitLimit({ units: 140_000 }), sell]);
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/solana/examples/curve-sell.ts)

## Graduate a coin

The buy that takes the last coins on sale completes the curve. In the same instruction, Escape
Curve opens the coin's EscapeSwap pool and seeds it with the SOL the curve collected and the
coins it held back for the pool. Any buy that takes the last coins does this; `graduate.ts`
builds one on purpose.

```bash
MINT="YourCoinMint…hub" TRADER="YourWalletAddress" npx tsx graduate.ts
```

Replace `YourCoinMint…hub` with a coin still on its curve and `YourWalletAddress` with the
buyer's wallet. The script prints the coins left and what completing the curve costs now. To
send the buy, add `SEND=1` and the buyer's `KEYPAIR` in place of `TRADER`.

The key lines: find the smallest SOL whose quote takes every coin left, then call `buy` with it
and with the coins left as the minimum.

```ts title="graduate.ts (key lines)" examples/graduate.ts#key
// The smallest SOL whose quote takes every coin left: a buy for more takes
// exactly what is left and is charged only for it.
let low = 0n;
let high = 1_000_000_000n;
while (!quoteBuy(state, high).completesCurve) high *= 2n;
while (low + 1n < high) {
  const mid = (low + high) / 2n;
  if (quoteBuy(state, mid).completesCurve) high = mid;
  else low = mid;
}
const buy = await curve.methods
  .buy({ solAmount: new BN(high.toString()), minTokensOut: new BN(big(state.tokenReserve).toString()) })
  .accountsStrict(await buyAccounts(mint, buyer, routing, state.whitelistMode === WHITELIST_GATED))
  .instruction();
```

- **Compute.** The graduation runs inside the buy, so it needs the larger budget: the script
  sets 420,000 units.
- **Offering more is safe.** A buy for more SOL than that still takes exactly the coins left
  and is charged only the SOL they cost, with its fees; the rest is never debited.
- **Another buy can land first.** The minimum is the coins left when the script ran. If
  another buy takes some of them first, this buy is refused with `SlippageExceeded`; run the
  script again.

The graduation emits `GraduationEvent`, naming the pool and its opening reserves. From then on
the coin trades in its pool; see [Coin lifecycle](./coin-lifecycle.md#graduation).

```ts examples/graduate.ts expandable
// Graduation: the buy that takes the last coins on sale completes the curve,
// and in the same instruction escape_curve opens the coin's EscapeSwap pool
// and seeds it with the collected SOL and the coins held back for it. This
// prints what completing a coin's curve costs now and builds that buy.
// Simulates by default; SEND=1 with KEYPAIR signs and sends it once the
// simulation succeeds.
// Usage: MINT=<coin mint> TRADER=<buyer> npx tsx graduate.ts
import { ComputeBudgetProgram, PublicKey } from "@solana/web3.js";
import { TOKEN_2022_PROGRAM_ID, createAssociatedTokenAccountIdempotentInstruction } from "@solana/spl-token";
import { BN, WHITELIST_GATED, ata, big, buyAccounts, checkNetwork, curve, env, quoteBuy, readCoin, routingOf, run, wallet } from "./escapehub.ts";

await checkNetwork();
const mint = new PublicKey(env("MINT"));
const buyer = wallet();
const { state } = await readCoin(mint);
if (state.isGraduated) throw new Error("this coin has already graduated");
const routing = await routingOf(mint);

// #region key
// The smallest SOL whose quote takes every coin left: a buy for more takes
// exactly what is left and is charged only for it.
let low = 0n;
let high = 1_000_000_000n;
while (!quoteBuy(state, high).completesCurve) high *= 2n;
while (low + 1n < high) {
  const mid = (low + high) / 2n;
  if (quoteBuy(state, mid).completesCurve) high = mid;
  else low = mid;
}
const buy = await curve.methods
  .buy({ solAmount: new BN(high.toString()), minTokensOut: new BN(big(state.tokenReserve).toString()) })
  .accountsStrict(await buyAccounts(mint, buyer, routing, state.whitelistMode === WHITELIST_GATED))
  .instruction();
// #endregion key

console.log(`coins on sale: ${big(state.tokenReserve)} base units; completing the curve costs ${high} lamports`);
await run(buyer, [
  // Graduation runs inside this buy: it needs the larger compute budget.
  ComputeBudgetProgram.setComputeUnitLimit({ units: 420_000 }),
  createAssociatedTokenAccountIdempotentInstruction(buyer, ata(buyer, mint), buyer, mint, TOKEN_2022_PROGRAM_ID),
  buy,
]);
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/solana/examples/graduate.ts)

## Shared setup

Every example imports `escapehub.ts`: the network and connection, the programs, address
derivation, the curve and pool math, coin creation and staged launches, and simulate-then-send.
Its header lists what each kind of script does: read, sign off chain, simulate, or send.

```ts examples/escapehub.ts expandable
// Shared setup for the EscapeHub Solana examples: the network, the
// connection, the programs, address derivation, the bonding-curve and pool
// math, coin creation and staged launches, and simulate-then-send.
//
// What a script does:
// - Read: read-coin.ts and read-events.ts, and whitelist.ts and
//   sharing-admin.ts without ACTION, read the chain and build no transaction.
// - Off-chain signing: sign-launch.ts signs a staged launch with KEYPAIR. It
//   reads nothing from the chain, needs no RPC endpoint and sends nothing.
// - Simulation: every other script, and whitelist.ts and sharing-admin.ts with
//   an ACTION, builds a transaction and simulates it unsigned, as the wallet
//   TRADER names (KEYPAIR's wallet when KEYPAIR is set). It needs no key.
// - Submission: with SEND=1 and KEYPAIR, those scripts then sign and send the
//   transaction, only if the simulation succeeded.
// Every script works on the network SOLANA_NETWORK names, and each one that
// talks to the chain first checks that its RPC endpoint serves that network.
//
// @coral-xyz/anchor is a CommonJS package: under Node's ES modules its classes
// come from its default export.
import anchor, { type Idl } from "@coral-xyz/anchor";
import { createHash, createPrivateKey, sign as cryptoSign } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  Connection,
  Ed25519Program,
  Keypair,
  PublicKey,
  SystemProgram,
  TransactionMessage,
  VersionedTransaction,
  type TransactionInstruction,
} from "@solana/web3.js";
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  AccountLayout,
  AccountState,
  NATIVE_MINT,
  TOKEN_2022_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  getAssociatedTokenAddressSync,
  getMint,
} from "@solana/spl-token";
import curveIdl from "../idl/escape_curve.json" with { type: "json" };
import feeIdl from "../idl/escape_fee.json" with { type: "json" };
import swapIdl from "../idl/escape_swap.json" with { type: "json" };

export const { BN, Program, utils } = anchor;
export type BN = InstanceType<typeof BN>;
type Program = InstanceType<typeof Program>;

// ---- The network ----

// The networks the examples work on. The programs have the same ids on both;
// the address lookup table and the network a staged launch is signed for
// differ. A cluster's genesis hash, the hash of its first block, tells which
// cluster an RPC endpoint serves. The Programs and addresses page lists both
// networks' genesis hashes and lookup tables.
const NETWORKS = {
  mainnet: {
    genesisHash: "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d",
    lookupTable: "3sqrQx3caP8BkDFM48jWUjRdi2WawaGU3xtcntG8fcUe",
    // Solana's public endpoint, used without RPC_URL. It is rate-limited: set
    // RPC_URL to your own endpoint.
    publicRpcUrl: "https://api.mainnet-beta.solana.com",
  },
  devnet: {
    genesisHash: "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG",
    lookupTable: "2Em9espWFNoN5bLfvaSE8qGiasSVSjRoc18vno8hrjRd",
    publicRpcUrl: "https://api.devnet.solana.com",
  },
} as const;

// The network is always named, never guessed: SOLANA_NETWORK=devnet or mainnet.
const named = process.env.SOLANA_NETWORK;
if (named !== "devnet" && named !== "mainnet") throw new Error("set SOLANA_NETWORK to devnet or mainnet");
export const SOLANA_NETWORK: keyof typeof NETWORKS = named;
const network = NETWORKS[SOLANA_NETWORK];
export const LOOKUP_TABLE = new PublicKey(network.lookupTable);

// An RPC URL can hold an API key, so no message names it whole: only its host.
const rpcUrl = (() => {
  try {
    const url = new URL(process.env.RPC_URL ?? network.publicRpcUrl);
    if (url.protocol === "https:" || url.protocol === "http:") return url;
  } catch {}
  throw new Error("RPC_URL is not an http(s) URL");
})();
export const RPC_URL = rpcUrl.href;
const rpcHost = rpcUrl.host;
const withoutUrl = (text: string) => text.split(RPC_URL).join(rpcHost);

export const connection = (() => {
  try {
    return new Connection(RPC_URL, "confirmed");
  } catch {
    throw new Error(`RPC_URL (${rpcHost}) is not an endpoint @solana/web3.js accepts`);
  }
})();

// Stops unless the RPC endpoint serves SOLANA_NETWORK: its genesis hash must
// be that network's. Every script that reads the chain calls it first, and run
// calls it again before it simulates, signs or sends; the endpoint is asked
// once.
let networkChecked: Promise<void> | undefined;
export function checkNetwork(): Promise<void> {
  networkChecked ??= (async () => {
    let genesisHash: string;
    try {
      genesisHash = await connection.getGenesisHash();
    } catch (error) {
      const reason = withoutUrl(error instanceof Error ? error.message : String(error));
      throw new Error(`could not read the genesis hash of ${rpcHost}, so its network is unknown: nothing was signed or sent (${reason})`);
    }
    if (genesisHash !== network.genesisHash) {
      throw new Error(`${rpcHost} serves the cluster with genesis hash ${genesisHash}, not ${SOLANA_NETWORK} (${network.genesisHash}): nothing was signed or sent`);
    }
  })();
  return networkChecked;
}
export const curve = new Program(curveIdl as Idl, { connection });
export const fee = new Program(feeIdl as Idl, { connection });
export const swap = new Program(swapIdl as Idl, { connection });
export const CURVE = curve.programId;
export const FEE = fee.programId;
export const SWAP = new PublicKey("EscapeSwCMQocQoabyGaXDyN1BmhCR6orUV7kmxFRmY");

export const pda = (seeds: Buffer[], program: PublicKey): PublicKey =>
  PublicKey.findProgramAddressSync(seeds, program)[0];

// A wallet's (or a program account's) Token-2022 token account for a coin.
export const ata = (owner: PublicKey, mint: PublicKey): PublicKey =>
  getAssociatedTokenAddressSync(mint, owner, true, TOKEN_2022_PROGRAM_ID);

// A wallet's wrapped SOL account (the classic Token program).
export const wsolAccount = (owner: PublicKey): PublicKey =>
  getAssociatedTokenAddressSync(NATIVE_MINT, owner, true, TOKEN_PROGRAM_ID);

export const big = (n: BN | number | bigint): bigint => BigInt(n.toString());

export function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`set ${name}`);
  return value;
}

// Reads an account and decodes it with its program's IDL. Anchor names the
// account types in camelCase: the IDL's BondingCurve is "bondingCurve".
async function decode<T>(program: Program, name: string, address: PublicKey): Promise<T> {
  const info = await connection.getAccountInfo(address);
  if (!info) throw new Error(`${name} ${address.toBase58()} does not exist`);
  if (!info.owner.equals(program.programId)) throw new Error(`${address.toBase58()} is not a ${name}`);
  return program.coder.accounts.decode<T>(name, info.data);
}

// ---- The bonding curve ----

export interface BondingCurve {
  tokenMint: PublicKey;
  creator: PublicKey;
  solReserve: BN;
  tokenReserve: BN;
  virtualSolReserve: BN;
  virtualTokenReserve: BN;
  isGraduated: boolean;
  whitelistMode: number;
  protocolFeeBps: number;
  creatorFeeBps: number;
}

export const WHITELIST_GATED = 1;

export async function readCoin(mint: PublicKey) {
  const address = pda([Buffer.from("bonding-curve"), mint.toBuffer()], CURVE);
  const state = await decode<BondingCurve>(curve, "bondingCurve", address);
  return { address, state };
}

// One fee leg: floor(amount × bps / 10000). The protocol and creator legs are
// each rounded down on their own.
const feeLeg = (amount: bigint, bps: number): bigint => (amount * BigInt(bps)) / 10_000n;

// Tokens out for an exact SOL input. A buy that would take more than the
// tokens left takes exactly what is left and graduates the coin; it is charged
// only for those tokens, and the rest of the SOL is never debited.
export function quoteBuy(s: BondingCurve, solIn: bigint) {
  const net = solIn - feeLeg(solIn, s.protocolFeeBps) - feeLeg(solIn, s.creatorFeeBps);
  const vSol = big(s.virtualSolReserve);
  const vToken = big(s.virtualTokenReserve);
  let newVToken = (vSol * vToken) / (vSol + net);
  if (newVToken < vToken) newVToken += 1n;
  const out = vToken - newVToken;
  const left = big(s.tokenReserve);
  return out >= left
    ? { tokensOut: left, completesCurve: true }
    : { tokensOut: out, completesCurve: false };
}

// SOL out for an exact token input, after both fee legs.
export function quoteSell(s: BondingCurve, tokensIn: bigint) {
  const vSol = big(s.virtualSolReserve);
  const vToken = big(s.virtualTokenReserve);
  let gross = vSol - (vSol * vToken) / (vToken + tokensIn);
  if (gross > big(s.solReserve)) gross = big(s.solReserve);
  const solOut = gross - feeLeg(gross, s.protocolFeeBps) - feeLeg(gross, s.creatorFeeBps);
  return { solOut };
}

export const withSlippage = (amount: bigint, slippageBps: number): bigint =>
  (amount * BigInt(10_000 - slippageBps)) / 10_000n;

// A bonding-curve trade's fee recipient: a protocol treasury that holds at
// least its rent-exempt minimum.
export async function feeRecipient(): Promise<PublicKey> {
  const config = await decode<{ paused: boolean; protocolTreasuries: PublicKey[] }>(
    curve, "globalConfig", pda([Buffer.from("curve_config")], CURVE),
  );
  if (config.paused) throw new Error("trading is stopped");
  const infos = await connection.getMultipleAccountsInfo(config.protocolTreasuries);
  const live: PublicKey[] = [];
  for (const [i, info] of infos.entries()) {
    if (!info) continue;
    const minimum = await connection.getMinimumBalanceForRentExemption(info.data.length);
    if (info.lamports >= minimum) live.push(config.protocolTreasuries[i]);
  }
  if (live.length === 0) throw new Error("no protocol treasury can receive the fee");
  return live[Math.floor(Math.random() * live.length)];
}

// Where a trade's creator fee goes, on the curve and in the pool alike: the
// trader's cashback account for a Cashback coin, the coin's fee vault for a
// Sharing coin.
export async function creatorFeeDestination(mint: PublicKey, trader: PublicKey): Promise<PublicKey> {
  const config = await decode<{ routing: { cashback?: object; sharing?: object } }>(
    fee, "routingConfig", pda([Buffer.from("routing_config"), mint.toBuffer()], FEE),
  );
  return config.routing.cashback
    ? pda([Buffer.from("user_cashback"), trader.toBuffer()], FEE)
    : pda([Buffer.from("fee-vault"), mint.toBuffer()], FEE);
}

// ---- Creator fees ----

// A user's Cashback account and what it can claim.
export async function readCashback(user: PublicKey) {
  const address = pda([Buffer.from("user_cashback"), user.toBuffer()], FEE);
  const state = await decode<{ accrued: BN; claimed: BN }>(fee, "userCashbackAccumulator", address);
  return { address, claimable: big(state.accrued) - big(state.claimed) };
}

// A Sharing coin's fee vault: its admin, its recipients and their balances.
export async function readFeeVault(mint: PublicKey) {
  const address = pda([Buffer.from("fee-vault"), mint.toBuffer()], FEE);
  const state = await decode<{
    admin: PublicKey;
    frozen: boolean;
    allocations: { recipient: PublicKey; shareBps: number }[];
    balances: { recipient: PublicKey; claimable: BN }[];
  }>(fee, "feeVault", address);
  return { address, ...state };
}

// ---- The EscapeSwap pool of a graduated coin ----

interface FeeTier {
  marketCapLowerQuoteUnits: BN;
  marketCapUpperQuoteUnits: BN;
  creatorFeeCbps: number;
  protocolFeeCbps: number;
  lpFeeCbps: number;
}

interface PoolState {
  token0Vault: PublicKey;
  token1Vault: PublicKey;
  token0Mint: PublicKey;
  token1Mint: PublicKey;
  canonical: boolean;
}

const CBPS = 1_000_000n; // fee rates are in centi-basis points: 1_000_000 = 100%
const U64_MAX = (1n << 64n) - 1n;
const ceilDiv = (a: bigint, b: bigint): bigint => (a + b - 1n) / b;

export async function readPool(mint: PublicKey) {
  const configAddress = pda([Buffer.from("swap_config")], SWAP);
  const address = pda([Buffer.from("pool"), configAddress.toBuffer(), mint.toBuffer()], SWAP);
  const config = await decode<{ feeTiers: FeeTier[]; protocolTreasuries: PublicKey[] }>(
    swap, "globalConfig", configAddress,
  );
  const state = await decode<PoolState>(swap, "poolState", address);
  if (!state.canonical) throw new Error("not a canonical EscapeHub pool");
  const baseIsToken0 = state.token0Mint.equals(mint);
  const baseVault = baseIsToken0 ? state.token0Vault : state.token1Vault;
  const quoteVault = baseIsToken0 ? state.token1Vault : state.token0Vault;
  const [base, quote, coin] = await Promise.all([
    connection.getTokenAccountBalance(baseVault),
    connection.getTokenAccountBalance(quoteVault),
    getMint(connection, mint, "confirmed", TOKEN_2022_PROGRAM_ID),
  ]);
  const baseReserve = BigInt(base.value.amount);
  const quoteReserve = BigInt(quote.value.amount);

  // The pool's fee tier follows its market cap in lamports:
  // quote reserve × coin supply / base reserve.
  let marketCap = (quoteReserve * coin.supply) / baseReserve;
  if (marketCap > U64_MAX) marketCap = U64_MAX;
  // A market cap at the u64 ceiling belongs to the open top tier.
  const top = config.feeTiers[config.feeTiers.length - 1];
  const tier = config.feeTiers.find(
    (t) => big(t.marketCapLowerQuoteUnits) <= marketCap && marketCap < big(t.marketCapUpperQuoteUnits),
  ) ?? (marketCap === U64_MAX && big(top.marketCapUpperQuoteUnits) === U64_MAX ? top : undefined);
  if (!tier) throw new Error(`no fee tier covers a market cap of ${marketCap} lamports`);

  return { address, configAddress, config, baseVault, quoteVault, baseReserve, quoteReserve, tier };
}

type Pool = Awaited<ReturnType<typeof readPool>>;

// Coin out for an exact SOL input. A buy pays the whole tier fee (LP,
// protocol and creator) out of its SOL, each part rounded up together.
export function quotePoolBuy(p: Pool, solIn: bigint) {
  const rate = BigInt(p.tier.lpFeeCbps + p.tier.protocolFeeCbps + p.tier.creatorFeeCbps);
  const net = solIn - ceilDiv(solIn * rate, CBPS);
  return { tokensOut: (net * p.baseReserve) / (p.quoteReserve + net) };
}

// SOL out for an exact coin input. A sell pays the LP fee out of the coins it
// sells, then the protocol and creator fees out of the SOL it receives.
export function quotePoolSell(p: Pool, tokensIn: bigint) {
  const net = tokensIn - ceilDiv(tokensIn * BigInt(p.tier.lpFeeCbps), CBPS);
  const gross = (net * p.quoteReserve) / (p.baseReserve + net);
  const solOut = gross
    - (gross * BigInt(p.tier.protocolFeeCbps)) / CBPS
    - (gross * BigInt(p.tier.creatorFeeCbps)) / CBPS;
  return { solOut };
}

// A pool swap's protocol fee destination: the wrapped SOL account of a pool
// treasury, initialized and owned by that treasury.
export async function swapFeeDestination(treasuries: PublicKey[]): Promise<PublicKey> {
  const accounts = treasuries.map(wsolAccount);
  const infos = await connection.getMultipleAccountsInfo(accounts);
  const live = accounts.filter((_, i) => {
    const info = infos[i];
    if (!info || !info.owner.equals(TOKEN_PROGRAM_ID) || info.data.length !== AccountLayout.span) return false;
    const token = AccountLayout.decode(info.data);
    return token.mint.equals(NATIVE_MINT) && token.owner.equals(treasuries[i]) && token.state === AccountState.Initialized;
  });
  if (live.length === 0) throw new Error("no pool treasury can receive the fee");
  return live[Math.floor(Math.random() * live.length)];
}

// ---- Who acts ----

// KEYPAIR is the path of a Solana CLI keypair file: needed only to send a
// transaction or to sign a staged launch. Without it, TRADER names the wallet
// a simulation runs as.
// The file holds 64 bytes: the key's 32-byte seed, then its public key.
const keypairBytes = process.env.KEYPAIR
  ? Uint8Array.from(JSON.parse(readFileSync(process.env.KEYPAIR, "utf8")) as number[])
  : undefined;
export const signer: Keypair | undefined = keypairBytes ? Keypair.fromSecretKey(keypairBytes) : undefined;
export const signerSeed: Uint8Array | undefined = keypairBytes?.subarray(0, 32);
export const wallet = (): PublicKey => signer?.publicKey ?? new PublicKey(env("TRADER"));
const sending = process.env.SEND === "1";

// ---- Simulate, then (with SEND=1) send ----

// Compiles the instructions as a v0 transaction from `payer` and simulates it,
// unsigned: the node skips the signature check and uses a fresh blockhash.
// Only if the simulation succeeds, and with SEND=1 and the payer's KEYPAIR, it
// then signs, sends and confirms the transaction. Nothing is simulated, signed
// or sent unless the endpoint serves SOLANA_NETWORK.
export async function run(payer: PublicKey, instructions: TransactionInstruction[]) {
  await checkNetwork();
  const table = (await connection.getAddressLookupTable(LOOKUP_TABLE)).value;
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash();
  const message = new TransactionMessage({
    payerKey: payer,
    recentBlockhash: blockhash,
    instructions,
  }).compileToV0Message(table ? [table] : []);
  const tx = new VersionedTransaction(message);
  const result = await connection.simulateTransaction(tx, {
    sigVerify: false,
    replaceRecentBlockhash: true,
  });
  console.log(`transaction size: ${tx.serialize().length} bytes`);
  console.log(`compute units: ${result.value.unitsConsumed ?? "unknown"}`);
  console.log(result.value.err ? `FAILED: ${JSON.stringify(result.value.err)}` : "simulation succeeded");
  for (const line of (result.value.logs ?? []).slice(-12)) console.log(`  ${line}`);
  if (result.value.err) {
    process.exitCode = 1;
    return;
  }
  if (!sending) return;
  if (!signer || !signer.publicKey.equals(payer)) throw new Error("SEND=1 needs KEYPAIR, the payer's keypair file");
  tx.sign([signer]);
  const signature = await connection.sendTransaction(tx);
  const confirmed = await connection.confirmTransaction({ signature, blockhash, lastValidBlockHeight }, "confirmed");
  if (confirmed.value.err) throw new Error(`${signature} failed: ${JSON.stringify(confirmed.value.err)}`);
  console.log(`sent: ${signature}`);
  return signature;
}

// ---- Creating a coin ----

// Every EscapeHub mint is a program-derived address of escape_curve whose
// base58 text ends in "hub". A big-endian 32-byte address ends in "hub"
// exactly when it is 137610 modulo 58³.
export function endsInHub(address: Uint8Array): boolean {
  let r = 0;
  for (const byte of address) r = (r * 256 + byte) % 195_112;
  return r === 137_610;
}

const PDA_MARKER = Buffer.from("ProgramDerivedAddress");
function programAddress(seeds: Buffer[], program: PublicKey): Uint8Array {
  return createHash("sha256").update(Buffer.concat([...seeds, program.toBuffer(), PDA_MARKER])).digest();
}
const u64le = (n: bigint) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(n); return b; };

// A search for a mint ending in "hub" tries hundreds of thousands of
// addresses and can take seconds. It pauses now and then to let Node handle
// its connections: an RPC connection the endpoint closed meanwhile is then
// dropped, not reused for the next request.
const pause = () => new Promise<void>((resolve) => setImmediate(resolve));

// A creator-signed coin's mint: ["mint", "v1", creator, u64le(nonce)] at a
// bump the client chooses. Try nonces at bump 255 until the address is a
// valid program-derived address ending in "hub" that no coin uses yet (the
// seeds hold no name, so each of a creator's coins needs its own nonce).
export async function findCreatorMint(creator: PublicKey): Promise<{ mint: PublicKey; nonce: bigint; bump: number }> {
  for (let nonce = 0n; ; nonce++) {
    if (nonce % 65_536n === 0n) await pause();
    const seeds = [Buffer.from("mint"), Buffer.from("v1"), creator.toBuffer(), u64le(nonce), Buffer.from([255])];
    const candidate = programAddress(seeds, CURVE);
    if (!endsInHub(candidate) || PublicKey.isOnCurve(candidate)) continue;
    const mint = new PublicKey(candidate);
    if (!(await connection.getAccountInfo(mint))) return { mint, nonce, bump: 255 };
  }
}

// The launch curve every new coin starts on, from the curve's configuration.
export async function launchCurve(): Promise<BondingCurve> {
  const config = await decode<{
    initialVirtualSol: BN; initialVirtualTokenReserves: BN; initialRealTokenReserves: BN; paused: boolean;
  }>(curve, "globalConfig", pda([Buffer.from("curve_config")], CURVE));
  if (config.paused) throw new Error("trading is stopped");
  return {
    tokenMint: PublicKey.default, creator: PublicKey.default, solReserve: new BN(0),
    tokenReserve: config.initialRealTokenReserves,
    virtualSolReserve: config.initialVirtualSol, virtualTokenReserve: config.initialVirtualTokenReserves,
    isGraduated: false, whitelistMode: 0,
    // Every coin copies the program's curve fee rates at its creation.
    protocolFeeBps: idlConstant("CURVE_PROTOCOL_FEE_BPS"),
    creatorFeeBps: idlConstant("CURVE_CREATOR_FEE_BPS"),
  };
}

function idlConstant(name: string): number {
  // Anchor renames the IDL's constants to camelCase: compare without case or underscores.
  const plain = (s: string) => s.replace(/_/g, "").toLowerCase();
  const constant = curve.idl.constants?.find((c) => plain(c.name) === plain(name));
  if (!constant) throw new Error(`the escape_curve IDL has no ${name}`);
  return Number(constant.value);
}

export type FeeRouting = "cashback" | "sharing";
export const routingArg = (r: FeeRouting) => (r === "sharing" ? { sharing: {} } : { cashback: {} });
// A coin's creator-fee routing, chosen for good at its creation.
export async function routingOf(mint: PublicKey): Promise<FeeRouting> {
  const config = await decode<{ routing: { sharing?: object } }>(
    fee, "routingConfig", pda([Buffer.from("routing_config"), mint.toBuffer()], FEE),
  );
  return config.routing.sharing ? "sharing" : "cashback";
}
export const feeVaultOf = (mint: PublicKey) => pda([Buffer.from("fee-vault"), mint.toBuffer()], FEE);
export const cashbackOf = (user: PublicKey) => pda([Buffer.from("user_cashback"), user.toBuffer()], FEE);

// The accounts every curve buy names, for a coin whose fee routing and
// whitelist are known (also before the coin exists, inside its creation).
export async function buyAccounts(mint: PublicKey, buyer: PublicKey, routing: FeeRouting, gated: boolean) {
  const bondingCurve = pda([Buffer.from("bonding-curve"), mint.toBuffer()], CURVE);
  const swapConfig = pda([Buffer.from("swap_config")], SWAP);
  const poolState = pda([Buffer.from("pool"), swapConfig.toBuffer(), mint.toBuffer()], SWAP);
  const lpMint = pda([Buffer.from("pool_lp_mint"), poolState.toBuffer()], SWAP);
  return {
    globalConfig: pda([Buffer.from("curve_config")], CURVE),
    bondingCurve,
    curveVault: pda([Buffer.from("curve-vault"), mint.toBuffer()], CURVE),
    tokenVault: ata(bondingCurve, mint),
    buyerTokenAccount: ata(buyer, mint),
    buyer,
    tokenMint: mint,
    feeRecipient: await feeRecipient(),
    feeProgram: FEE,
    feeRouterConfig: pda([Buffer.from("fee_router")], FEE),
    cpiAuthority: pda([Buffer.from("cpi_authority")], CURVE),
    routingConfig: pda([Buffer.from("routing_config"), mint.toBuffer()], FEE),
    creatorFeeDestination: routing === "sharing" ? feeVaultOf(mint) : cashbackOf(buyer),
    escapeSwapProgram: SWAP,
    escapeSwapGlobalConfig: swapConfig,
    escapeSwapAuthority: pda([Buffer.from("vault_and_lp_mint_auth_seed")], SWAP),
    poolState,
    lpMint,
    curveLpToken: ata(bondingCurve, lpMint),
    baseVault: pda([Buffer.from("pool_vault"), poolState.toBuffer(), mint.toBuffer()], SWAP),
    quoteVault: pda([Buffer.from("pool_vault"), poolState.toBuffer(), NATIVE_MINT.toBuffer()], SWAP),
    wsolMint: NATIVE_MINT,
    quoteTokenProgram: TOKEN_PROGRAM_ID,
    token2022Program: TOKEN_2022_PROGRAM_ID,
    associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
    systemProgram: SystemProgram.programId,
    // An optional account that is absent is passed as the program's own id.
    whitelist: gated ? pda([Buffer.from("whitelist"), mint.toBuffer()], CURVE) : CURVE,
    feeEventAuthority: pda([Buffer.from("__event_authority")], FEE),
    eventAuthority: pda([Buffer.from("__event_authority")], CURVE),
    program: CURVE,
  };
}

// ---- Staged launches ----

// A launch is signed for SOLANA_NETWORK: its signature is valid on that
// network only.
export interface StagedLaunch {
  creator: PublicKey;
  name: string;
  symbol: string;
  uri: string;
  routing: FeeRouting;
  nonce: bigint;
}

// sha256 of the network's domain tag, the creator, the fee routing's ordinal
// and the three strings, each after its u32 little-endian byte length.
export function launchHash(l: Omit<StagedLaunch, "nonce">): Buffer {
  const h = createHash("sha256");
  h.update(`escapehub:staged-launch:${SOLANA_NETWORK}`);
  h.update(l.creator.toBuffer());
  h.update(Buffer.from([l.routing === "sharing" ? 1 : 0]));
  for (const s of [l.name, l.symbol, l.uri]) {
    const bytes = Buffer.from(s, "utf8");
    const len = Buffer.alloc(4);
    len.writeUInt32LE(bytes.length);
    h.update(len);
    h.update(bytes);
  }
  return h.digest();
}

// The staged mint: ["mint", "staged", creator, launch hash, u64le(nonce)] at
// bump 255, the first nonce from 0 that gives a valid address ending in "hub".
export async function findStagedMint(l: Omit<StagedLaunch, "nonce">): Promise<{ mint: PublicKey; nonce: bigint }> {
  const hash = launchHash(l);
  for (let nonce = 0n; ; nonce++) {
    if (nonce % 65_536n === 0n) await pause();
    const seeds = [Buffer.from("mint"), Buffer.from("staged"), l.creator.toBuffer(), hash, u64le(nonce), Buffer.from([255])];
    const candidate = programAddress(seeds, CURVE);
    if (endsInHub(candidate) && !PublicKey.isOnCurve(candidate)) return { mint: new PublicKey(candidate), nonce };
  }
}

// A name, symbol or link as the launch text shows it: a backslash doubled,
// and every control character and the line and paragraph separators as \u
// with four upper-case hex digits, so no value can add or end a line.
function escapeValue(s: string): string {
  let out = "";
  for (const ch of s) {
    const cp = ch.codePointAt(0)!;
    if (ch === "\\") out += "\\\\";
    else if (cp <= 0x1f || (cp >= 0x7f && cp <= 0x9f) || cp === 0x2028 || cp === 0x2029) {
      out += `\\u${cp.toString(16).toUpperCase().padStart(4, "0")}`;
    } else out += ch;
  }
  return out;
}

// The exact text the creator signs.
export function launchMessage(l: Omit<StagedLaunch, "nonce">, mint: PublicKey): Buffer {
  return Buffer.from([
    "EscapeHub token launch",
    `Token: ${mint.toBase58()}`,
    `Name: ${escapeValue(l.name)}`,
    `Symbol: ${escapeValue(l.symbol)}`,
    `Metadata: ${escapeValue(l.uri)}`,
    `Creator fees: ${l.routing === "sharing" ? "Sharing" : "Cashback"}`,
  ].join("\n"), "utf8");
}

// An Ed25519 signature from a key's 32-byte seed, by Node's own crypto.
export function signMessage(seed: Uint8Array, message: Buffer): Buffer {
  const der = Buffer.concat([Buffer.from("302e020100300506032b657004220420", "hex"), Buffer.from(seed)]);
  const key = createPrivateKey({ key: der, format: "der", type: "pkcs8" });
  return cryptoSign(null, message, key);
}

// The creator signature's instruction: the Ed25519 program in its standard
// one-signature layout (public key at 16, signature at 48, message at 112),
// placed LAST in the transaction.
export const creatorSignatureInstruction = (creator: PublicKey, message: Buffer, signature: Buffer) =>
  Ed25519Program.createInstructionWithPublicKey({ publicKey: creator.toBytes(), message, signature });
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/solana/examples/escapehub.ts)

## After graduation

<Warning>
Once `isGraduated` is true, the curve refuses trades with `AlreadyGraduated`, and the coin
trades in its pool: see [Trading in EscapeSwap pools](./escapeswap-pools.md).
</Warning>
