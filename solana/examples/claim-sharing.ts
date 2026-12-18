// A Sharing claim: a recipient claims their own balance in a Sharing coin's
// fee vault and signs the claim. Simulates it, unsigned, by default; SEND=1
// with KEYPAIR signs and sends it.
// Usage: MINT=<Sharing coin mint> TRADER=<recipient> npx tsx claim-sharing.ts
import { ComputeBudgetProgram, PublicKey } from "@solana/web3.js";
import { FEE, big, checkNetwork, env, fee, pda, readFeeVault, run, wallet } from "./escapehub.ts";

await checkNetwork();
const mint = new PublicKey(env("MINT"));
const recipient = wallet();

const vault = await readFeeVault(mint);
const balance = vault.balances.find((b) => b.recipient.equals(recipient));
console.log(`claimable: ${balance ? big(balance.claimable) : 0n} lamports`);

const claim = await fee.methods
  .claimSharing()
  .accountsStrict({
    feeVault: vault.address,
    tokenMint: mint,
    recipient,
    eventAuthority: pda([Buffer.from("__event_authority")], FEE),
    program: FEE,
  })
  .instruction();

await run(recipient, [ComputeBudgetProgram.setComputeUnitLimit({ units: 40_000 }), claim]);
