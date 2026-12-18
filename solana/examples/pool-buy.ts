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
