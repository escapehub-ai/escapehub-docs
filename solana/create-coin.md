---
title: "Create a coin"
description: "Create a coin with its creator's signature, with a first buy and a whitelist, or as a staged launch that its first buyer creates."
---

A coin is created in one of two ways. Its creator can create it with `create`, signing the
transaction. Or the creator signs the launch off chain, for free, and whoever makes the coin's
first purchase creates it with `create_staged_and_buy`: a staged launch. Either way the coin is
a Token-2022 mint whose address ends in `hub`, with its own bonding curve and a creator-fee
routing chosen for good.

<Note>
The code is the [example project](../getting-started.md#the-examples). The scripts on this page
that build a transaction simulate it by default; add `SEND=1` and `KEYPAIR` to sign and send
([Send a transaction](../getting-started.md#send-a-transaction)). `whitelist.ts` without
`ACTION` only reads, and `sign-launch.ts` signs offline and sends nothing
([What each script does](../getting-started.md#what-each-script-does)). Try a creation on
devnet first.
</Note>

| | `create` | Staged launch |
|---|---|---|
| Who signs the creation | The creator, in the transaction | The creator, off chain; the first buyer signs the transaction |
| Who pays for the coin's accounts | The creator | The first buyer |
| First buy | Optional, by the creator, in the same transaction | Required, by whoever makes it, in the same instruction |
| Buy whitelist | Optional | None |
| Creator-fee routing | Chosen in `create`, fixed for good | Named in the signed text, fixed for good |

## Create with `create`

```bash
NAME="My Coin" SYMBOL="MYC" URI="https://example.com/my-coin.json" TRADER="YourWalletAddress" npx tsx create-coin.ts
```

Replace the name, the symbol and the link to the coin's metadata JSON with your own, and
`YourWalletAddress` with the creator's wallet. To send it, use the creator's keypair:
`SEND="1" KEYPAIR="$HOME/.config/solana/id.json"` in place of `TRADER`.

These variables are optional:

| Variable | Default | Meaning |
|---|---|---|
| `FEE_ROUTING` | `cashback` | `cashback` or `sharing`: where every trade's creator fee goes. See [Creator fees](./creator-fees.md). |
| `BUY_LAMPORTS` | no buy | The creator's first buy, in lamports, in the same transaction. |
| `WHITELIST` | no whitelist | Comma-separated wallets that may buy until the creator opens trading. |
| `SLIPPAGE_BPS` | `100` | The first buy's slippage tolerance, in basis points. |

The key lines: find the mint, call `create`, and add the creator's first buy when there is one.

```ts title="create-coin.ts (key lines)" examples/create-coin.ts#key
// 1. The mint: a program-derived address of the creator and a nonce, ending in "hub".
const { mint, nonce, bump } = await findCreatorMint(creator);
const bondingCurve = pda([Buffer.from("bonding-curve"), mint.toBuffer()], CURVE);

// 2. The creation.
const create = await curve.methods
  .create({
    name: env("NAME"),
    symbol: env("SYMBOL"),
    uri: env("URI"),
    feeRouting: routingArg(routing),
    nonce: new BN(nonce.toString()),
    mintBump: bump,
    whitelist,
  })
  .accountsStrict({
    globalConfig: pda([Buffer.from("curve_config")], CURVE),
    creator,
    tokenMint: mint,
    bondingCurve,
    curveVault: pda([Buffer.from("curve-vault"), mint.toBuffer()], CURVE),
    tokenVault: ata(bondingCurve, mint),
    cpiAuthority: pda([Buffer.from("cpi_authority")], CURVE),
    feeProgram: FEE,
    feeRouterConfig: pda([Buffer.from("fee_router")], FEE),
    routingConfig: pda([Buffer.from("routing_config"), mint.toBuffer()], FEE),
    // A Sharing coin's fee vault is created with it; a Cashback coin has none.
    feeVault: routing === "sharing" ? feeVaultOf(mint) : CURVE,
    tokenProgram: TOKEN_2022_PROGRAM_ID,
    associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
    systemProgram: SystemProgram.programId,
    whitelist: whitelist.length > 0 ? pda([Buffer.from("whitelist"), mint.toBuffer()], CURVE) : CURVE,
    feeEventAuthority: pda([Buffer.from("__event_authority")], FEE),
    eventAuthority: pda([Buffer.from("__event_authority")], CURVE),
    program: CURVE,
  })
  .instruction();
const instructions: TransactionInstruction[] = [create];

// 3. The creator's first buy, on the fresh launch curve, in the same transaction.
if (buyLamports > 0n) {
  const quote = quoteBuy(await launchCurve(), buyLamports);
  instructions.push(
    createAssociatedTokenAccountIdempotentInstruction(creator, ata(creator, mint), creator, mint, TOKEN_2022_PROGRAM_ID),
    await curve.methods
      .buy({ solAmount: new BN(buyLamports.toString()), minTokensOut: new BN(withSlippage(quote.tokensOut, slippageBps).toString()) })
      .accountsStrict(await buyAccounts(mint, creator, routing, whitelist.length > 0))
      .instruction(),
  );
  console.log(`first buy: ${quote.tokensOut} base units for ${buyLamports} lamports`);
}
```

### The mint

A coin created with `create` has its mint at the program-derived address
`["mint", "v1", creator, u64le(nonce)]` of Escape Curve, at a bump the creator passes as
`mint_bump`. Every EscapeHub mint's address ends in `hub`, and the program refuses any other
(`MintSuffixNotHub`), so the client tries nonces: `findCreatorMint` in the
[shared setup](./bonding-curve.md#shared-setup) tries nonces from 0 at bump 255 and takes the
first valid program-derived address that ends in `hub` and holds no account. The seeds hold no
name, so each of a creator's coins takes its own nonce.

### What `create` does

In one instruction, `create` creates the mint, its metadata and the coin's `BondingCurve`, and
gives up the mint authority and the metadata authorities: nobody can mint more of the coin or
change its name, symbol or metadata afterwards. It records the creator-fee routing in the
coin's `RoutingConfig` and, for a Sharing coin, creates the coin's fee vault with the creator
as its first recipient and admin. It emits `TokenCreated` and `RoutingConfigInitialized`.

A name or symbol that is empty or too long is refused (`NameEmpty`, `NameTooLong`,
`SymbolEmpty`, `SymbolTooLong`); the [Escape Curve reference](./reference/escape-curve.md#errors)
lists every error.

### The first buy

With `BUY_LAMPORTS`, the same transaction holds three instructions: `create`, then the
creator's Token-2022 token account for the coin, then an ordinary `buy`. The buy is quoted on
the launch curve every new coin starts from, read from Escape Curve's `GlobalConfig`
(`launchCurve` in the shared setup), and its accounts can be derived before the coin exists.

The script sets the compute budget from the transaction's contents: 250,000 units, plus 550 per
whitelist address, plus 200,000 with a first buy.

```ts examples/create-coin.ts expandable
// Creates a coin, signed by its creator, with an optional first buy in the
// same transaction and an optional buy whitelist. Simulates by default;
// SEND=1 with KEYPAIR signs and sends.
// Usage: NAME="My Coin" SYMBOL="MYC" URI="https://…/coin.json" TRADER=<creator> npx tsx create-coin.ts
// Optional: FEE_ROUTING=cashback|sharing (default cashback), BUY_LAMPORTS=<the
// creator's first buy, in lamports>, WHITELIST=<address,address,…> (only
// these wallets may buy until the creator opens trading; the creator always may).
import { ComputeBudgetProgram, PublicKey, SystemProgram, type TransactionInstruction } from "@solana/web3.js";
import { ASSOCIATED_TOKEN_PROGRAM_ID, TOKEN_2022_PROGRAM_ID, createAssociatedTokenAccountIdempotentInstruction } from "@solana/spl-token";
import {
  BN, CURVE, FEE, ata, buyAccounts, checkNetwork, curve, env, feeVaultOf, findCreatorMint, launchCurve, pda, quoteBuy,
  routingArg, run, wallet, withSlippage, type FeeRouting,
} from "./escapehub.ts";

await checkNetwork();
const creator = wallet();
const routing = (process.env.FEE_ROUTING ?? "cashback") as FeeRouting;
if (routing !== "cashback" && routing !== "sharing") throw new Error("FEE_ROUTING must be cashback or sharing");
const whitelist = (process.env.WHITELIST ?? "").split(",").filter(Boolean).map((a) => new PublicKey(a.trim()));
const buyLamports = process.env.BUY_LAMPORTS ? BigInt(process.env.BUY_LAMPORTS) : 0n;
const slippageBps = Number(process.env.SLIPPAGE_BPS ?? "100");

// #region key
// 1. The mint: a program-derived address of the creator and a nonce, ending in "hub".
const { mint, nonce, bump } = await findCreatorMint(creator);
const bondingCurve = pda([Buffer.from("bonding-curve"), mint.toBuffer()], CURVE);

// 2. The creation.
const create = await curve.methods
  .create({
    name: env("NAME"),
    symbol: env("SYMBOL"),
    uri: env("URI"),
    feeRouting: routingArg(routing),
    nonce: new BN(nonce.toString()),
    mintBump: bump,
    whitelist,
  })
  .accountsStrict({
    globalConfig: pda([Buffer.from("curve_config")], CURVE),
    creator,
    tokenMint: mint,
    bondingCurve,
    curveVault: pda([Buffer.from("curve-vault"), mint.toBuffer()], CURVE),
    tokenVault: ata(bondingCurve, mint),
    cpiAuthority: pda([Buffer.from("cpi_authority")], CURVE),
    feeProgram: FEE,
    feeRouterConfig: pda([Buffer.from("fee_router")], FEE),
    routingConfig: pda([Buffer.from("routing_config"), mint.toBuffer()], FEE),
    // A Sharing coin's fee vault is created with it; a Cashback coin has none.
    feeVault: routing === "sharing" ? feeVaultOf(mint) : CURVE,
    tokenProgram: TOKEN_2022_PROGRAM_ID,
    associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
    systemProgram: SystemProgram.programId,
    whitelist: whitelist.length > 0 ? pda([Buffer.from("whitelist"), mint.toBuffer()], CURVE) : CURVE,
    feeEventAuthority: pda([Buffer.from("__event_authority")], FEE),
    eventAuthority: pda([Buffer.from("__event_authority")], CURVE),
    program: CURVE,
  })
  .instruction();
const instructions: TransactionInstruction[] = [create];

// 3. The creator's first buy, on the fresh launch curve, in the same transaction.
if (buyLamports > 0n) {
  const quote = quoteBuy(await launchCurve(), buyLamports);
  instructions.push(
    createAssociatedTokenAccountIdempotentInstruction(creator, ata(creator, mint), creator, mint, TOKEN_2022_PROGRAM_ID),
    await curve.methods
      .buy({ solAmount: new BN(buyLamports.toString()), minTokensOut: new BN(withSlippage(quote.tokensOut, slippageBps).toString()) })
      .accountsStrict(await buyAccounts(mint, creator, routing, whitelist.length > 0))
      .instruction(),
  );
  console.log(`first buy: ${quote.tokensOut} base units for ${buyLamports} lamports`);
}
// #endregion key

console.log(`mint: ${mint.toBase58()}`);
await run(creator, [
  ComputeBudgetProgram.setComputeUnitLimit({ units: 250_000 + 550 * whitelist.length + (buyLamports > 0n ? 200_000 : 0) }),
  ...instructions,
]);
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/solana/examples/create-coin.ts)

## Whitelists

A coin created with a whitelist starts gated: its `whitelistMode` is `1`, and only the wallets
on its whitelist, and the coin's creator, can buy on its curve. Anyone else's buy is refused
with `NotWhitelisted`. The list is stored in the `Whitelist` account at `["whitelist", mint]`
under Escape Curve.

EscapeHub's own app accepts up to 80 addresses. The program sets no limit of its own, but each
address adds 32 bytes to the `create` instruction, so a long list makes the transaction larger.

The creator manages the whitelist with two instructions:

- `open_and_close_whitelist` opens the coin to everyone (`whitelistMode` becomes `2`, for good)
  and closes the whitelist account, returning its rent to the creator.
- `close_whitelist` returns the whitelist account's rent to the creator once trading is open or
  the coin has graduated, and is refused with `WhitelistNotClosable` while the whitelist still
  gates buys. After `open_and_close_whitelist` there is no account left to close.

Any other signer is refused with `Unauthorized`.

<CodeGroup>

```bash title="Read"
MINT="YourCoinMint…hub" npx tsx whitelist.ts
```

```bash title="Open to everyone"
SEND="1" KEYPAIR="$HOME/.config/solana/id.json" MINT="YourCoinMint…hub" ACTION="open" npx tsx whitelist.ts
```

```bash title="Reclaim the rent"
SEND="1" KEYPAIR="$HOME/.config/solana/id.json" MINT="YourCoinMint…hub" ACTION="close" npx tsx whitelist.ts
```

</CodeGroup>

Replace `YourCoinMint…hub` with the coin's mint and the keypair path with the creator's keypair
file. Reading needs no key.

```ts title="whitelist.ts (key lines)" examples/whitelist.ts#key
console.log(`whitelist: ${["none: anyone may buy", "on: only the listed wallets and the creator may buy", "opened: anyone may buy"][state.whitelistMode]}`);
const info = await connection.getAccountInfo(whitelist);
if (info) {
  const list = curve.coder.accounts.decode<{ addresses: PublicKey[] }>("whitelist", info.data);
  for (const a of list.addresses) console.log(`  ${a.toBase58()}`);
}

const action = process.env.ACTION;
if (action === "open" || action === "close") {
  // Only the coin's creator signs either.
  const ix = await (action === "open" ? curve.methods.openAndCloseWhitelist() : curve.methods.closeWhitelist())
    .accountsStrict({
      bondingCurve,
      whitelist,
      creator: wallet(),
      eventAuthority: pda([Buffer.from("__event_authority")], CURVE),
      program: CURVE,
    })
    .instruction();
  await run(wallet(), [ComputeBudgetProgram.setComputeUnitLimit({ units: 30_000 }), ix]);
}
```

```ts examples/whitelist.ts expandable
// A coin created with a buy whitelist: reads who may buy, and lets the
// creator open trading to everyone (ACTION=open, one-way; it also closes the
// whitelist account and returns its rent), or reclaim the whitelist account's
// rent once trading is open or the coin has graduated (ACTION=close).
// Without ACTION it only reads. With one it simulates by default; SEND=1 with
// KEYPAIR signs and sends.
// Usage: MINT=<coin mint> npx tsx whitelist.ts
//    or: MINT=<coin mint> ACTION=open TRADER=<creator> npx tsx whitelist.ts
import { ComputeBudgetProgram, PublicKey } from "@solana/web3.js";
import { CURVE, checkNetwork, connection, curve, env, pda, readCoin, run, wallet } from "./escapehub.ts";

await checkNetwork();
const mint = new PublicKey(env("MINT"));
const { address: bondingCurve, state } = await readCoin(mint);
const whitelist = pda([Buffer.from("whitelist"), mint.toBuffer()], CURVE);

// #region key
console.log(`whitelist: ${["none: anyone may buy", "on: only the listed wallets and the creator may buy", "opened: anyone may buy"][state.whitelistMode]}`);
const info = await connection.getAccountInfo(whitelist);
if (info) {
  const list = curve.coder.accounts.decode<{ addresses: PublicKey[] }>("whitelist", info.data);
  for (const a of list.addresses) console.log(`  ${a.toBase58()}`);
}

const action = process.env.ACTION;
if (action === "open" || action === "close") {
  // Only the coin's creator signs either.
  const ix = await (action === "open" ? curve.methods.openAndCloseWhitelist() : curve.methods.closeWhitelist())
    .accountsStrict({
      bondingCurve,
      whitelist,
      creator: wallet(),
      eventAuthority: pda([Buffer.from("__event_authority")], CURVE),
      program: CURVE,
    })
    .instruction();
  await run(wallet(), [ComputeBudgetProgram.setComputeUnitLimit({ units: 30_000 }), ix]);
}
// #endregion key
console.log(`creator: ${state.creator.toBase58()}`);
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/solana/examples/whitelist.ts)

## Staged launch

In a staged launch the creator signs the coin's details off chain, for free, and the coin does
not exist on chain until its first purchase. Whoever makes that purchase creates the coin and
buys it in one instruction, `create_staged_and_buy`, and pays for the coin's accounts. The
creator stays the coin's creator.

<Steps>
<Step title="The creator signs the launch">

```bash
KEYPAIR="$HOME/.config/solana/id.json" NAME="My Coin" SYMBOL="MYC" URI="https://example.com/my-coin.json" OUT="launch.json" npx tsx sign-launch.ts
```

Use the creator's keypair file and your own coin details. Add `FEE_ROUTING="sharing"` for a
Sharing coin; the default is Cashback. The script sends nothing: it signs the launch text and
writes the launch, its mint and the signature to `launch.json`.

```ts title="sign-launch.ts (key lines)" examples/sign-launch.ts#key
const launch = { creator: signer.publicKey, name: env("NAME"), symbol: env("SYMBOL"), uri: env("URI"), routing };
// The staged mint commits to the network, the creator and every detail.
const { mint, nonce } = await findStagedMint(launch);
// The creator signs the exact launch text, which names that mint.
const message = launchMessage(launch, mint);
const signature = signMessage(signerSeed, message);
```

</Step>
<Step title="Anyone makes the first purchase">

```bash
LAUNCH="launch.json" BUY_LAMPORTS="100000000" TRADER="BuyerWalletAddress" npx tsx first-purchase.ts
```

Replace `BuyerWalletAddress` with the buyer's wallet, and set the SOL to spend in lamports. To
send it, use the buyer's keypair: `SEND="1" KEYPAIR="$HOME/.config/solana/id.json"` in place of
`TRADER`. The script refuses a launch signed for a different network.

```ts title="first-purchase.ts (key lines)" examples/first-purchase.ts#key
const { mint, nonce } = await findStagedMint(launch);
if (!mint.equals(new PublicKey(file.mint))) throw new Error("the launch file's mint does not match its details");
const quote = quoteBuy(await launchCurve(), solAmount);

const { buyer: _buyer, buyerTokenAccount, whitelist: _whitelist, ...accounts } = await buyAccounts(mint, buyer, launch.routing, false);
const firstPurchase = await curve.methods
  .createStagedAndBuy({
    creator: launch.creator,
    name: launch.name,
    symbol: launch.symbol,
    uri: launch.uri,
    feeRouting: routingArg(launch.routing),
    nonce: new BN(nonce.toString()),
    solAmount: new BN(solAmount.toString()),
    minTokensOut: new BN(withSlippage(quote.tokensOut, slippageBps).toString()),
  })
  .accountsStrict({
    ...accounts,
    payer: buyer,
    buyerTokenAccount,
    feeVault: launch.routing === "sharing" ? feeVaultOf(mint) : CURVE,
    instructionsSysvar: SYSVAR_INSTRUCTIONS_PUBKEY,
  })
  .instruction();

// The creator's signature over the exact launch text: the LAST instruction.
const signature = Buffer.from(file.signature, "base64");
const creatorSignature = creatorSignatureInstruction(launch.creator, launchMessage(launch, mint), signature);
```

</Step>
</Steps>

<Warning>
A launch signature is valid on one network only: the one `SOLANA_NETWORK` names, which the
scripts require. `sign-launch.ts` signs offline and talks to no RPC endpoint, so nothing checks
that network for it: set `SOLANA_NETWORK="mainnet"` to sign a mainnet launch.
`first-purchase.ts` refuses a launch file signed for a different network.
</Warning>

### What the creator signs

The creator signs this exact six-line text, its lines joined by a line feed with none after the
last:

```text
EscapeHub token launch
Token: YourStagedMint…hub
Name: My Coin
Symbol: MYC
Metadata: https://example.com/my-coin.json
Creator fees: Cashback
```

The last line reads `Sharing` for a Sharing coin. In the name, symbol and link a backslash is
doubled, and every control character and the line and paragraph separators are written as `\u`
with four upper-case hex digits, so no value can add or end a line.

The `Token` line names the staged mint: the program-derived address
`["mint", "staged", creator, launch hash, u64le(nonce)]` of Escape Curve at bump 255, for the
first nonce from 0 whose address is valid and ends in `hub`. The launch hash is the SHA-256 of
the network's domain tag (`escapehub:staged-launch:devnet` or `escapehub:staged-launch:mainnet`),
the creator, the routing (`0` Cashback, `1` Sharing) and the name, symbol and link, each after
its byte length as a little-endian `u32`. The mint commits to the network, the creator and
every detail, so a signature cannot be used for another coin or on another network.

[Supported flows](../coverage.md) lists how these scripts were tested.

### The first purchase

`create_staged_and_buy` takes the launch details, the nonce, the SOL to spend and the minimum
tokens to receive. It creates the coin exactly as signed and makes the first purchase in the
same instruction, buying the way `buy` does; a purchase that completes the curve graduates the
coin there too. A staged launch has no whitelist.

- **The creator's signature** rides in an Ed25519 signature-verification instruction placed
  last in the transaction (`creatorSignatureInstruction`). The program checks that it signs the
  launch's exact text with the creator's key.
- **A purchase is required.** The coin cannot be created without one.
- **A race has one winner.** Of two buyers racing to make the first purchase, one creates the
  coin. The other's transaction fails and buys nothing: its `create_staged_and_buy` finds the
  coin's accounts already in use and fails with the System program's error `0`, reported as
  `{"InstructionError":[1,{"Custom":0}]}` in the script's transaction.
- **Anyone can make it.** The signed launch is all a buyer needs, so anyone who has
  `launch.json` can create the coin.
- **Compute.** The script sets 450,000 units, or 700,000 when the purchase completes the curve.

```ts examples/sign-launch.ts expandable
// Step 1 of a staged launch: the creator signs the coin's details off chain,
// for free. Whoever makes the first purchase creates the coin (step 2,
// first-purchase.ts); the creator stays its creator. The signature is valid
// on one network only: the one SOLANA_NETWORK names. Signs offline: it reads
// nothing from the chain, needs no RPC endpoint, and sends nothing.
// Usage: KEYPAIR=<creator keypair file> NAME="My Coin" SYMBOL="MYC" URI="https://…/coin.json" OUT="launch.json" npx tsx sign-launch.ts
// Optional: FEE_ROUTING=cashback|sharing (default cashback).
import { writeFileSync } from "node:fs";
import { SOLANA_NETWORK, env, findStagedMint, launchMessage, signMessage, signer, signerSeed, type FeeRouting } from "./escapehub.ts";

if (!signer || !signerSeed) throw new Error("set KEYPAIR to the creator's keypair file: the creator signs the launch");
const routing = (process.env.FEE_ROUTING ?? "cashback") as FeeRouting;

// #region key
const launch = { creator: signer.publicKey, name: env("NAME"), symbol: env("SYMBOL"), uri: env("URI"), routing };
// The staged mint commits to the network, the creator and every detail.
const { mint, nonce } = await findStagedMint(launch);
// The creator signs the exact launch text, which names that mint.
const message = launchMessage(launch, mint);
const signature = signMessage(signerSeed, message);
// #endregion key

writeFileSync(env("OUT"), JSON.stringify({
  network: SOLANA_NETWORK,
  creator: launch.creator.toBase58(),
  name: launch.name,
  symbol: launch.symbol,
  uri: launch.uri,
  routing,
  nonce: nonce.toString(),
  mint: mint.toBase58(),
  signature: signature.toString("base64"),
}, null, 2) + "\n");
console.log(`signed:\n${message.toString("utf8")}`);
console.log(`mint ${mint.toBase58()} (not on chain until the first purchase); written to ${env("OUT")}`);
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/solana/examples/sign-launch.ts)

```ts examples/first-purchase.ts expandable
// Step 2 of a staged launch: the first purchase creates the signed coin and
// buys it in one instruction. Anyone can make it, paying for the coin's
// accounts; the creator's signature rides in an Ed25519 instruction placed
// last. Of two racing first buyers one creates the coin; the other's
// transaction fails and buys nothing. Simulates by default; SEND=1 with
// KEYPAIR signs and sends.
// Usage: LAUNCH="launch.json" BUY_LAMPORTS=<SOL in, in lamports> TRADER=<buyer> npx tsx first-purchase.ts
import { readFileSync } from "node:fs";
import { ComputeBudgetProgram, PublicKey, SYSVAR_INSTRUCTIONS_PUBKEY } from "@solana/web3.js";
import {
  BN, CURVE, SOLANA_NETWORK, buyAccounts, checkNetwork, creatorSignatureInstruction, curve, env, feeVaultOf, findStagedMint,
  launchCurve, launchMessage, quoteBuy, routingArg, run, wallet, withSlippage, type FeeRouting,
} from "./escapehub.ts";

await checkNetwork();

const file = JSON.parse(readFileSync(env("LAUNCH"), "utf8")) as {
  network: string; creator: string; name: string; symbol: string; uri: string; routing: FeeRouting; nonce: string; mint: string; signature: string;
};
if (file.network !== SOLANA_NETWORK) throw new Error(`the launch was signed for ${file.network}, not ${SOLANA_NETWORK}`);
const launch = { creator: new PublicKey(file.creator), name: file.name, symbol: file.symbol, uri: file.uri, routing: file.routing };
const buyer = wallet();
const solAmount = BigInt(env("BUY_LAMPORTS"));
const slippageBps = Number(process.env.SLIPPAGE_BPS ?? "100");

// #region key
const { mint, nonce } = await findStagedMint(launch);
if (!mint.equals(new PublicKey(file.mint))) throw new Error("the launch file's mint does not match its details");
const quote = quoteBuy(await launchCurve(), solAmount);

const { buyer: _buyer, buyerTokenAccount, whitelist: _whitelist, ...accounts } = await buyAccounts(mint, buyer, launch.routing, false);
const firstPurchase = await curve.methods
  .createStagedAndBuy({
    creator: launch.creator,
    name: launch.name,
    symbol: launch.symbol,
    uri: launch.uri,
    feeRouting: routingArg(launch.routing),
    nonce: new BN(nonce.toString()),
    solAmount: new BN(solAmount.toString()),
    minTokensOut: new BN(withSlippage(quote.tokensOut, slippageBps).toString()),
  })
  .accountsStrict({
    ...accounts,
    payer: buyer,
    buyerTokenAccount,
    feeVault: launch.routing === "sharing" ? feeVaultOf(mint) : CURVE,
    instructionsSysvar: SYSVAR_INSTRUCTIONS_PUBKEY,
  })
  .instruction();

// The creator's signature over the exact launch text: the LAST instruction.
const signature = Buffer.from(file.signature, "base64");
const creatorSignature = creatorSignatureInstruction(launch.creator, launchMessage(launch, mint), signature);
// #endregion key

console.log(`first purchase of ${mint.toBase58()}: ${quote.tokensOut} base units for ${solAmount} lamports`);
await run(buyer, [
  ComputeBudgetProgram.setComputeUnitLimit({ units: quote.completesCurve ? 700_000 : 450_000 }),
  firstPurchase,
  creatorSignature,
]);
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/solana/examples/first-purchase.ts)

## Next

Once created, the coin trades on its curve: see
[Trading on the bonding curve](./bonding-curve.md). Its creation, trades and graduation emit
events: see [Events and errors](./events-and-errors.md).
