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
