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
