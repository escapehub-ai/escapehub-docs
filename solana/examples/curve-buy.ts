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
