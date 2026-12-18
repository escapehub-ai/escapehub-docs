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
