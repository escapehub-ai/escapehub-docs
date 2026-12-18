---
title: "Trading in EscapeSwap pools"
description: "Find a graduated coin's pool, quote a swap with the program's own math, and build a pool buy or sell for an exact input or an exact output."
---

A graduated coin trades in its EscapeSwap pool: a constant-product pool of the coin against
wrapped SOL, created and seeded by the buy that graduated it. Each graduated coin has exactly
one canonical pool. Read a pool, quote a swap the way the program computes it, and build a buy
or a sell. The [shared setup](./bonding-curve.md#shared-setup) holds the pool reads and math
(`readPool`, `quotePoolBuy`, `quotePoolSell`).

<Note>
The code is the [example project](../getting-started.md#the-examples). Use a coin that has
graduated: a coin still on its curve has no pool yet. `pool-buy.ts` and `pool-sell.ts` build a
transaction and simulate it without a signature. With `SEND=1` and `KEYPAIR` they then sign and
send it once the simulation succeeds
([Send a transaction](../getting-started.md#send-a-transaction)). `read-coin.ts` only reads.
</Note>

## Run it

<Tabs>
<Tab title="Buy">

<CodeGroup>

```bash title="Exact SOL in"
MINT="YourCoinMint…hub" TRADER="YourWalletAddress" LAMPORTS="10000000" npx tsx pool-buy.ts
```

```bash title="Exact coins out"
MINT="YourCoinMint…hub" TRADER="YourWalletAddress" TOKENS_OUT="1000000000000" npx tsx pool-buy.ts
```

</CodeGroup>

Replace `YourCoinMint…hub` with a graduated coin's mint and `YourWalletAddress` with the
buyer's wallet. `LAMPORTS` is the SOL to spend; `TOKENS_OUT` is the exact coins to receive, in
base units.

The key lines: for exact SOL in, call `swap_base_input` with the SOL and the minimum coins; for
exact coins out, call `swap_base_output` with the most SOL to spend and the coins.

```ts title="pool-buy.ts (key lines)" examples/pool-buy.ts#key
// Exact input (swap_base_input): LAMPORTS for at least the quote less the
// slippage. Exact output (swap_base_output): exactly TOKENS_OUT, spending at
// most the SOL the quote needs plus the slippage.
let solIn: bigint;
let method;
if (process.env.TOKENS_OUT) {
  const target = BigInt(process.env.TOKENS_OUT);
  if (target >= pool.baseReserve) throw new Error("the pool holds fewer coins than that");
  let low = 0n;
  let high = 1_000_000n;
  while (quotePoolBuy(pool, high).tokensOut < target) high *= 2n;
  while (low + 1n < high) {
    const mid = (low + high) / 2n;
    if (quotePoolBuy(pool, mid).tokensOut >= target) high = mid;
    else low = mid;
  }
  solIn = (high * BigInt(10_000 + slippageBps) + 9_999n) / 10_000n;
  console.log(`quote: exactly ${target} base units for at most ${solIn} lamports`);
  method = swap.methods.swapBaseOutput(new BN(solIn.toString()), new BN(target.toString()));
} else {
  solIn = BigInt(env("LAMPORTS"));
  const quote = quotePoolBuy(pool, solIn);
  console.log(`quote: ${quote.tokensOut} base units for ${solIn} lamports`);
  method = swap.methods.swapBaseInput(new BN(solIn.toString()), new BN(withSlippage(quote.tokensOut, slippageBps).toString()));
}
const traderWsol = wsolAccount(trader);
const traderCoin = ata(trader, mint);

const swapIx = await method
```

The [whole script](#buy) also wraps the SOL, derives the accounts and simulates the
transaction.

</Tab>
<Tab title="Sell">

<CodeGroup>

```bash title="Exact coins in"
MINT="YourCoinMint…hub" TRADER="YourWalletAddress" TOKENS="100000000000" npx tsx pool-sell.ts
```

```bash title="Exact SOL out"
MINT="YourCoinMint…hub" TRADER="YourWalletAddress" LAMPORTS_OUT="10000000" npx tsx pool-sell.ts
```

</CodeGroup>

Replace `YourCoinMint…hub` with a graduated coin's mint and `YourWalletAddress` with a wallet
holding the coin. `TOKENS` is the coins to sell, in base units; `LAMPORTS_OUT` is the SOL to
receive. Without either, the script sells a tenth of the trader's balance.

The key lines: for exact coins in, call `swap_base_input` with the coins and the minimum SOL;
for exact SOL out, call `swap_base_output` with the most coins to spend and the SOL.

```ts title="pool-sell.ts (key lines)" examples/pool-sell.ts#key
// Exact input (swap_base_input): TOKENS coins for at least the quote less the
// slippage. Exact output (swap_base_output): LAMPORTS_OUT (the program's fee
// rounding can add a lamport or two), spending at most the coins the quote
// needs plus the slippage.
const exactOut = process.env.LAMPORTS_OUT ? BigInt(process.env.LAMPORTS_OUT) : undefined;
let method;
if (exactOut !== undefined) {
  let low = 0n;
  let high = balance;
  if (quotePoolSell(pool, balance).solOut < exactOut) throw new Error("the trader's whole balance sells for less than that");
  while (low + 1n < high) {
    const mid = (low + high) / 2n;
    if (quotePoolSell(pool, mid).solOut >= exactOut) high = mid;
    else low = mid;
  }
  let maxIn = (high * BigInt(10_000 + slippageBps) + 9_999n) / 10_000n;
  if (maxIn > balance) maxIn = balance;
  console.log(`quote: exactly ${exactOut} lamports for at most ${maxIn} base units`);
  method = swap.methods.swapBaseOutput(new BN(maxIn.toString()), new BN(exactOut.toString()));
} else {
  const tokensIn = process.env.TOKENS ? BigInt(process.env.TOKENS) : balance / 10n;
  if (tokensIn <= 0n || tokensIn > balance) throw new Error(`the trader holds ${balance} base units`);
  const quote = quotePoolSell(pool, tokensIn);
  console.log(`quote: ${quote.solOut} lamports for ${tokensIn} base units`);
  method = swap.methods.swapBaseInput(new BN(tokensIn.toString()), new BN(withSlippage(quote.solOut, slippageBps).toString()));
}

const swapIx = await method
```

The [whole script](#sell) also derives the accounts, unwraps the SOL and simulates the
transaction.

</Tab>
</Tabs>

To send either trade, add `SEND=1` and the trader's `KEYPAIR` in place of `TRADER`.

## Read a pool

The pool is the `PoolState` account at `["pool", escape_swap_global_config, mint]` under
EscapeSwap. It names the pool's two vaults and their mints; the coin is the base side and
wrapped SOL the quote side. The pool's reserves are the balances of its two vaults.

`read-coin.ts` prints a graduated coin's pool, its reserves, its fee tier and its price.

## Fees

A pool swap pays three fees, set by the pool's current fee tier: an LP fee that stays in the
pool, a protocol fee, and a creator fee that follows the coin's routing (see
[Creator fees](./creator-fees.md)). EscapeSwap's `GlobalConfig` holds the tier table. Each
tier covers a range of market cap, and a pool's tier is the one its market cap falls in:

```text
market cap (lamports) = quote reserve × coin supply / base reserve
```

<Info>
Fee rates are in centi-basis points: `1_000_000` is 100%. Read the table from the chain
rather than hard-coding it: it applies to every pool, and a pool moves between tiers as its
market cap changes.
</Info>

- **Buy (SOL in).** The swap takes the whole tier fee (LP + protocol + creator) out of the SOL,
  rounded up together: `fee = ceil(solIn × (lp + protocol + creator) / 1_000_000)`. The
  rest swaps at `out = floor(net × baseReserve / (quoteReserve + net))`.
- **Sell (coin in).** The swap takes the LP fee out of the coins, rounded up:
  `net = tokensIn − ceil(tokensIn × lp / 1_000_000)`. It swaps
  `gross = floor(net × quoteReserve / (baseReserve + net))`, then takes the protocol and
  creator fees out of `gross`, each rounded down.

## Accounts a swap needs

Every pool swap, in both directions, names the same 25 accounts. Besides the fixed accounts on
[Programs and addresses](./programs.md), it derives these:

| Account | How to find it |
|---|---|
| `pool_state` | PDA `["pool", escape_swap_global_config, mint]` under EscapeSwap |
| `input_vault`, `output_vault` | The pool's two vaults, from `PoolState` |
| `input_token_account`, `output_token_account` | The trader's wrapped SOL account (classic Token program) and the trader's Token-2022 account for the coin, in the direction of the swap |
| `curve_global_config` | Escape Curve's `GlobalConfig` at `["curve_config"]`: the pool reads the global stop from it |
| `protocol_fee_destination_ata` | The wrapped SOL account of one of EscapeSwap's `GlobalConfig.protocolTreasuries`, initialized and owned by that treasury |
| `routing_config` | PDA `["routing_config", mint]` under Escape Fee |
| `creator_fee_destination` | As on the curve: the trader's PDA `["user_cashback", trader]` (Cashback) or the coin's PDA `["fee-vault", mint]` (Sharing) under Escape Fee |
| `creator_fee_transient_wsol` | PDA `["creator_fee_transient", trader]` under EscapeSwap: a temporary wrapped SOL account the swap creates and closes itself. Pass it uninitialized; never create it yourself |
| `cpi_authority` | EscapeSwap's own `["cpi_authority"]` |

<Warning>
Pass `creator_fee_transient_wsol` uninitialized. The swap creates and closes it; a swap that
names any other account there is refused.
</Warning>

## Buy

A pool buy wraps the SOL it spends, swaps it for the coin, and unwraps what is left:

<Steps>
<Step title="Wrap the SOL">
Create the trader's wrapped SOL account if needed, transfer the SOL into it, and sync it. For
an exact-output buy, wrap the most the swap may spend.
</Step>
<Step title="Prepare the coin account">
Create the trader's Token-2022 account for the coin if needed.
</Step>
<Step title="Swap">
`swap_base_input` with the SOL to spend and the minimum coins to receive, or
`swap_base_output` with the most SOL to spend and the exact coins to receive.
</Step>
<Step title="Unwrap">
Close the wrapped SOL account, which returns to the trader any SOL the swap did not spend.
</Step>
</Steps>

```ts examples/pool-buy.ts expandable
// Buys a graduated coin in its EscapeSwap pool: for an exact amount of SOL
// (LAMPORTS), or exactly TOKENS_OUT coins. Simulates by default; SEND=1 with
// KEYPAIR signs and sends it once the simulation succeeds. The SOL the swap
// may spend is wrapped first, and what it does not spend is unwrapped back at
// the end.
// Usage: MINT=<graduated coin mint> TRADER=<wallet> LAMPORTS=<SOL in, in lamports> npx tsx pool-buy.ts
//    or: MINT=<graduated coin mint> TRADER=<wallet> TOKENS_OUT=<coins, base units> npx tsx pool-buy.ts
import { ComputeBudgetProgram, PublicKey, SystemProgram } from "@solana/web3.js";
import {
  NATIVE_MINT,
  TOKEN_2022_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
  createCloseAccountInstruction,
  createSyncNativeInstruction,
} from "@solana/spl-token";
import {
  BN, CURVE, FEE, SWAP, ata, checkNetwork, creatorFeeDestination, env, pda, quotePoolBuy, readPool, run,
  swap, swapFeeDestination, wallet, withSlippage, wsolAccount,
} from "./escapehub.ts";

await checkNetwork();
const mint = new PublicKey(env("MINT"));
const trader = wallet();
const slippageBps = Number(process.env.SLIPPAGE_BPS ?? "100");

const pool = await readPool(mint);
// #region key
// Exact input (swap_base_input): LAMPORTS for at least the quote less the
// slippage. Exact output (swap_base_output): exactly TOKENS_OUT, spending at
// most the SOL the quote needs plus the slippage.
let solIn: bigint;
let method;
if (process.env.TOKENS_OUT) {
  const target = BigInt(process.env.TOKENS_OUT);
  if (target >= pool.baseReserve) throw new Error("the pool holds fewer coins than that");
  let low = 0n;
  let high = 1_000_000n;
  while (quotePoolBuy(pool, high).tokensOut < target) high *= 2n;
  while (low + 1n < high) {
    const mid = (low + high) / 2n;
    if (quotePoolBuy(pool, mid).tokensOut >= target) high = mid;
    else low = mid;
  }
  solIn = (high * BigInt(10_000 + slippageBps) + 9_999n) / 10_000n;
  console.log(`quote: exactly ${target} base units for at most ${solIn} lamports`);
  method = swap.methods.swapBaseOutput(new BN(solIn.toString()), new BN(target.toString()));
} else {
  solIn = BigInt(env("LAMPORTS"));
  const quote = quotePoolBuy(pool, solIn);
  console.log(`quote: ${quote.tokensOut} base units for ${solIn} lamports`);
  method = swap.methods.swapBaseInput(new BN(solIn.toString()), new BN(withSlippage(quote.tokensOut, slippageBps).toString()));
}
const traderWsol = wsolAccount(trader);
const traderCoin = ata(trader, mint);

const swapIx = await method
// #endregion key
  .accountsStrict({
    payer: trader,
    authority: pda([Buffer.from("vault_and_lp_mint_auth_seed")], SWAP),
    globalConfig: pool.configAddress,
    curveGlobalConfig: pda([Buffer.from("curve_config")], CURVE),
    poolState: pool.address,
    inputTokenAccount: traderWsol,
    outputTokenAccount: traderCoin,
    inputVault: pool.quoteVault,
    outputVault: pool.baseVault,
    inputTokenProgram: TOKEN_PROGRAM_ID,
    outputTokenProgram: TOKEN_2022_PROGRAM_ID,
    inputTokenMint: NATIVE_MINT,
    outputTokenMint: mint,
    baseMint: mint,
    protocolFeeDestinationAta: await swapFeeDestination(pool.config.protocolTreasuries),
    feeProgram: FEE,
    feeRouterConfig: pda([Buffer.from("fee_router")], FEE),
    cpiAuthority: pda([Buffer.from("cpi_authority")], SWAP),
    routingConfig: pda([Buffer.from("routing_config"), mint.toBuffer()], FEE),
    creatorFeeDestination: await creatorFeeDestination(mint, trader),
    // The swap creates and closes this account itself; pass it uninitialized.
    creatorFeeTransientWsol: pda([Buffer.from("creator_fee_transient"), trader.toBuffer()], SWAP),
    systemProgram: SystemProgram.programId,
    feeEventAuthority: pda([Buffer.from("__event_authority")], FEE),
    eventAuthority: pda([Buffer.from("__event_authority")], SWAP),
    program: SWAP,
  })
  .instruction();

await run(trader, [
  ComputeBudgetProgram.setComputeUnitLimit({ units: 235_000 }),
  // Wrap the SOL the swap spends, take the coin, then unwrap what is left.
  createAssociatedTokenAccountIdempotentInstruction(trader, traderWsol, trader, NATIVE_MINT, TOKEN_PROGRAM_ID),
  SystemProgram.transfer({ fromPubkey: trader, toPubkey: traderWsol, lamports: solIn }),
  createSyncNativeInstruction(traderWsol),
  createAssociatedTokenAccountIdempotentInstruction(trader, traderCoin, trader, mint, TOKEN_2022_PROGRAM_ID),
  swapIx,
  createCloseAccountInstruction(traderWsol, trader, trader),
]);
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/solana/examples/pool-buy.ts)

## Sell

A pool sell swaps the coin for wrapped SOL and unwraps it in the same transaction:

```ts examples/pool-sell.ts expandable
// Sells a graduated coin in its EscapeSwap pool: an exact number of coins
// (TOKENS), or LAMPORTS_OUT of SOL out. Simulates by default; SEND=1 with
// KEYPAIR signs and sends it once the simulation succeeds.
// Usage: MINT=<graduated coin mint> TRADER=<wallet holding the coin> [TOKENS=<base units>] npx tsx pool-sell.ts
//    or: MINT=<graduated coin mint> TRADER=<wallet> LAMPORTS_OUT=<lamports> npx tsx pool-sell.ts
// Without either it sells a tenth of the trader's balance.
import { ComputeBudgetProgram, PublicKey, SystemProgram } from "@solana/web3.js";
import {
  NATIVE_MINT,
  TOKEN_2022_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
  createCloseAccountInstruction,
} from "@solana/spl-token";
import {
  BN, CURVE, FEE, SWAP, ata, checkNetwork, connection, creatorFeeDestination, env, pda, quotePoolSell, readPool,
  run, swap, wallet, swapFeeDestination, withSlippage, wsolAccount,
} from "./escapehub.ts";

await checkNetwork();
const mint = new PublicKey(env("MINT"));
const trader = wallet();
const slippageBps = Number(process.env.SLIPPAGE_BPS ?? "100");

const pool = await readPool(mint);
const traderCoin = ata(trader, mint);
const traderWsol = wsolAccount(trader);
const balance = BigInt((await connection.getTokenAccountBalance(traderCoin)).value.amount);
// #region key
// Exact input (swap_base_input): TOKENS coins for at least the quote less the
// slippage. Exact output (swap_base_output): LAMPORTS_OUT (the program's fee
// rounding can add a lamport or two), spending at most the coins the quote
// needs plus the slippage.
const exactOut = process.env.LAMPORTS_OUT ? BigInt(process.env.LAMPORTS_OUT) : undefined;
let method;
if (exactOut !== undefined) {
  let low = 0n;
  let high = balance;
  if (quotePoolSell(pool, balance).solOut < exactOut) throw new Error("the trader's whole balance sells for less than that");
  while (low + 1n < high) {
    const mid = (low + high) / 2n;
    if (quotePoolSell(pool, mid).solOut >= exactOut) high = mid;
    else low = mid;
  }
  let maxIn = (high * BigInt(10_000 + slippageBps) + 9_999n) / 10_000n;
  if (maxIn > balance) maxIn = balance;
  console.log(`quote: exactly ${exactOut} lamports for at most ${maxIn} base units`);
  method = swap.methods.swapBaseOutput(new BN(maxIn.toString()), new BN(exactOut.toString()));
} else {
  const tokensIn = process.env.TOKENS ? BigInt(process.env.TOKENS) : balance / 10n;
  if (tokensIn <= 0n || tokensIn > balance) throw new Error(`the trader holds ${balance} base units`);
  const quote = quotePoolSell(pool, tokensIn);
  console.log(`quote: ${quote.solOut} lamports for ${tokensIn} base units`);
  method = swap.methods.swapBaseInput(new BN(tokensIn.toString()), new BN(withSlippage(quote.solOut, slippageBps).toString()));
}

const swapIx = await method
// #endregion key
  .accountsStrict({
    payer: trader,
    authority: pda([Buffer.from("vault_and_lp_mint_auth_seed")], SWAP),
    globalConfig: pool.configAddress,
    curveGlobalConfig: pda([Buffer.from("curve_config")], CURVE),
    poolState: pool.address,
    inputTokenAccount: traderCoin,
    outputTokenAccount: traderWsol,
    inputVault: pool.baseVault,
    outputVault: pool.quoteVault,
    inputTokenProgram: TOKEN_2022_PROGRAM_ID,
    outputTokenProgram: TOKEN_PROGRAM_ID,
    inputTokenMint: mint,
    outputTokenMint: NATIVE_MINT,
    baseMint: mint,
    protocolFeeDestinationAta: await swapFeeDestination(pool.config.protocolTreasuries),
    feeProgram: FEE,
    feeRouterConfig: pda([Buffer.from("fee_router")], FEE),
    cpiAuthority: pda([Buffer.from("cpi_authority")], SWAP),
    routingConfig: pda([Buffer.from("routing_config"), mint.toBuffer()], FEE),
    creatorFeeDestination: await creatorFeeDestination(mint, trader),
    creatorFeeTransientWsol: pda([Buffer.from("creator_fee_transient"), trader.toBuffer()], SWAP),
    systemProgram: SystemProgram.programId,
    feeEventAuthority: pda([Buffer.from("__event_authority")], FEE),
    eventAuthority: pda([Buffer.from("__event_authority")], SWAP),
    program: SWAP,
  })
  .instruction();

await run(trader, [
  ComputeBudgetProgram.setComputeUnitLimit({ units: 235_000 }),
  // The SOL arrives as wrapped SOL; closing the account unwraps it to the trader.
  createAssociatedTokenAccountIdempotentInstruction(trader, traderWsol, trader, NATIVE_MINT, TOKEN_PROGRAM_ID),
  createAssociatedTokenAccountIdempotentInstruction(trader, traderCoin, trader, mint, TOKEN_2022_PROGRAM_ID),
  swapIx,
  createCloseAccountInstruction(traderWsol, trader, trader),
]);
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/solana/examples/pool-sell.ts)

## Exact output

`swap_base_output` takes the most to spend and the exact amount to receive
(`max_amount_in`, `amount_out`), and names the same accounts as `swap_base_input`. The trader
receives `amount_out` and spends at most `max_amount_in`. On a sell, the program's fee rounding
can add a lamport or two to the SOL received, never less.

The scripts work out `max_amount_in` from the pool's own math: they search the quote for the
smallest input that gives the output, then add the slippage tolerance.

<Tabs>
<Tab title="Buy for coins">

With `TOKENS_OUT`, `pool-buy.ts` finds the smallest SOL whose `quotePoolBuy` gives at least
`TOKENS_OUT` coins, adds the slippage, and calls `swap_base_output` with that maximum and
`TOKENS_OUT`. It wraps the maximum before the swap and unwraps what is left after it, so the
trader keeps any SOL the swap did not need. The pool must hold more coins than `TOKENS_OUT`.

</Tab>
<Tab title="Sell for SOL">

With `LAMPORTS_OUT`, `pool-sell.ts` finds the fewest coins whose `quotePoolSell` gives at least
`LAMPORTS_OUT` lamports, adds the slippage, capped at the trader's balance, and calls
`swap_base_output` with that maximum and `LAMPORTS_OUT`. The trader receives `LAMPORTS_OUT`,
or a lamport or two more from the fee rounding, unwrapped in the same transaction.

</Tab>
</Tabs>

A swap that would give less than its minimum, or cost more than its maximum, is refused with
`ExceededSlippage` and changes nothing.

## Compute and size

The examples set a 235,000 compute-unit limit for a pool swap and build a v0 transaction that
loads the network's address lookup table. While the global stop is set, every pool swap is
refused with `GloballyPaused`.
