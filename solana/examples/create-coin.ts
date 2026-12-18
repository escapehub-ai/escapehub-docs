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
