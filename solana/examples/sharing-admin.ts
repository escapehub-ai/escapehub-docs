// The Sharing admin of a coin (its creator until handed over) controls who
// shares its creator fee: replace the recipients and their shares, hand the
// role to another wallet in one step, or freeze the list for good. Without
// ACTION it only reads. With one it simulates by default; SEND=1 with KEYPAIR
// signs and sends.
// Usage: MINT=<Sharing coin mint> npx tsx sharing-admin.ts            (read)
//        … ACTION=set RECIPIENTS=<address,address> BPS=<7000,3000> TRADER=<admin>
//        … ACTION=transfer NEW_ADMIN=<address> TRADER=<admin>
//        … ACTION=freeze TRADER=<admin>
import { ComputeBudgetProgram, PublicKey } from "@solana/web3.js";
import { FEE, big, checkNetwork, env, fee, pda, readFeeVault, run, wallet } from "./escapehub.ts";

await checkNetwork();
const mint = new PublicKey(env("MINT"));
const vault = await readFeeVault(mint);
const common = { feeVault: vault.address, tokenMint: mint, eventAuthority: pda([Buffer.from("__event_authority")], FEE), program: FEE };

// #region key
console.log(`admin:  ${vault.admin.toBase58()}`);
console.log(`frozen: ${vault.frozen}`);
for (const a of vault.allocations) console.log(`  ${a.recipient.toBase58()}  ${a.shareBps / 100}%`);

switch (process.env.ACTION) {
  case "set": {
    // Up to 10 recipients; the shares are basis points summing to 10000.
    const recipients = env("RECIPIENTS").split(",").map((a) => new PublicKey(a.trim()));
    const shares = env("BPS").split(",").map((s) => Number(s.trim()));
    // A recipient left out of the new list who still holds a balance is paid
    // it in the same instruction: their wallets ride along, writable, in the
    // vault's balance order.
    const leavers = vault.balances
      .filter((b) => big(b.claimable) > 0n && !recipients.some((r) => r.equals(b.recipient)))
      .map((b) => ({ pubkey: b.recipient, isSigner: false, isWritable: true }));
    const ix = await fee.methods
      .setAllocations({ allocations: recipients.map((recipient, i) => ({ recipient, shareBps: shares[i] })) })
      .accountsStrict({ feeVault: vault.address, routingConfig: pda([Buffer.from("routing_config"), mint.toBuffer()], FEE), tokenMint: mint, creator: wallet(), eventAuthority: common.eventAuthority, program: FEE })
      .remainingAccounts(leavers)
      .instruction();
    await run(wallet(), [ComputeBudgetProgram.setComputeUnitLimit({ units: 170_000 }), ix]);
    break;
  }
  case "transfer": {
    const ix = await fee.methods.transferSharingAdmin(new PublicKey(env("NEW_ADMIN"))).accountsStrict({ ...common, admin: wallet() }).instruction();
    await run(wallet(), [ComputeBudgetProgram.setComputeUnitLimit({ units: 34_000 }), ix]);
    break;
  }
  case "freeze": {
    // One-way: no later change of recipients, shares or admin.
    const ix = await fee.methods.freezeSharingAdmin().accountsStrict({ ...common, admin: wallet() }).instruction();
    await run(wallet(), [ComputeBudgetProgram.setComputeUnitLimit({ units: 34_000 }), ix]);
    break;
  }
}
// #endregion key
