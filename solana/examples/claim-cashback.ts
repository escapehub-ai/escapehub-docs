// Builds a Cashback claim for a user and simulates it, unsigned. Anyone can
// submit a user's claim and pay its transaction fee; the cashback always goes to
// the user.
// Usage: TRADER=<wallet with cashback> npx tsx claim-cashback.ts
// Optional: USER_WALLET=<another wallet with cashback> (TRADER then submits
// and pays for its claim). SEND=1 with KEYPAIR signs and sends.
import { ComputeBudgetProgram, PublicKey } from "@solana/web3.js";
import { FEE, checkNetwork, env, fee, pda, readCashback, run, wallet } from "./escapehub.ts";

await checkNetwork();
const user = process.env.USER_WALLET ? new PublicKey(process.env.USER_WALLET) : wallet();
const cranker = wallet();

const cashback = await readCashback(user);
console.log(`claimable: ${cashback.claimable} lamports`);

const claim = await fee.methods
  .claimCashback()
  .accountsStrict({
    userCashbackAccumulator: cashback.address,
    user,
    cranker,
    eventAuthority: pda([Buffer.from("__event_authority")], FEE),
    program: FEE,
  })
  .instruction();

await run(cranker, [ComputeBudgetProgram.setComputeUnitLimit({ units: 29_000 }), claim]);
