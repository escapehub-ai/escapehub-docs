---
title: "Creator fees"
description: "Where each trade's creator fee goes, Cashback or Sharing, how it is claimed, and how a Sharing coin's recipients are managed."
---

Every trade of an EscapeHub coin, on its curve or in its pool, pays a creator fee. Escape Fee
routes it one of two ways, chosen when the coin is created and fixed for good. The coin's
`RoutingConfig` at `["routing_config", mint]` under Escape Fee records the choice.

| Routing | Where the fee goes | Who claims it |
|---|---|---|
| Cashback | The trader's own `UserCashbackAccumulator` at `["user_cashback", trader]` | Anyone can submit the claim; the SOL always goes to the trader |
| Sharing | The coin's `FeeVault` at `["fee-vault", mint]`, split between its recipients by their shares | Each recipient claims their own balance |

Each deposit emits `CreatorFeeDeposited`, naming the coin, the trader, where the fee came from
(the curve or the pool) and the routing. Claims keep working while the global stop is set.

<Note>
The code is the [example project](../getting-started.md#the-examples). The scripts on this page
that build a transaction simulate it by default. With `SEND=1` and `KEYPAIR` they sign and send
it once the simulation succeeds ([Send a transaction](../getting-started.md#send-a-transaction)).
`sharing-admin.ts` without `ACTION` only reads.
</Note>

## Cashback

A Cashback account adds up what a user has earned on every Cashback coin they traded
(`accrued`) and what they have claimed (`claimed`). `claim_cashback` pays the difference to
the user. Any wallet can submit it and pay its transaction fee, so a service can settle
cashback for its users.

<CodeGroup>

```bash title="Your own cashback"
TRADER="YourWalletAddress" npx tsx claim-cashback.ts
```

```bash title="Another user's cashback"
USER_WALLET="TheirWalletAddress" TRADER="YourWalletAddress" npx tsx claim-cashback.ts
```

</CodeGroup>

Replace `YourWalletAddress` with the wallet that submits the claim and pays its fee. With
`USER_WALLET`, the claim is for that wallet, and its cashback goes to it. To send the claim,
use the submitting wallet's keypair: `SEND="1" KEYPAIR="$HOME/.config/solana/id.json"` in place
of `TRADER`.

```ts examples/claim-cashback.ts expandable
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
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/solana/examples/claim-cashback.ts)

## Sharing

A Sharing coin's fee vault lists up to ten recipients, each with a share in basis points of
every fee (the shares add up to `10000`), and keeps a claimable balance per recipient. The
coin's creator is the first recipient and the vault's admin.

`claim_sharing`, signed by a recipient, pays that recipient's balance:

```bash
MINT="YourCoinMint…hub" TRADER="RecipientWalletAddress" npx tsx claim-sharing.ts
```

Replace `YourCoinMint…hub` with a Sharing coin's mint and `RecipientWalletAddress` with one of
its recipients. The recipient signs their own claim. To send it, use the recipient's keypair:
`SEND="1" KEYPAIR="$HOME/.config/solana/id.json"` in place of `TRADER`.

```ts examples/claim-sharing.ts expandable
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
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/solana/examples/claim-sharing.ts)

## Manage a Sharing coin

The vault's admin, the coin's creator until the role is handed over, decides who shares the
creator fee:

- `set_allocations` replaces the recipient list: one to ten recipients, each with a share above
  zero, no recipient twice, the shares adding up to `10000`. The balances of the recipients who
  stay are untouched. A recipient left out while holding a balance is paid it in the same
  instruction, with a `SharingClaimed` event: pass each such wallet as an extra writable
  account after the instruction's accounts, in the order of the vault's `balances`, and pass
  none when nobody leaves with a balance. The IDL names the signer `creator`; it must be the
  vault's current admin.
- `transfer_sharing_admin` hands the admin role to another wallet in one step.
- `freeze_sharing_admin` freezes the vault for good: the recipient list and the admin can no
  longer change. Claims stay available, frozen or not.

<CodeGroup>

```bash title="Read"
MINT="YourCoinMint…hub" npx tsx sharing-admin.ts
```

```bash title="Set recipients"
MINT="YourCoinMint…hub" TRADER="AdminWalletAddress" ACTION="set" RECIPIENTS="FirstWalletAddress,SecondWalletAddress" BPS="7000,3000" npx tsx sharing-admin.ts
```

```bash title="Hand over"
MINT="YourCoinMint…hub" TRADER="AdminWalletAddress" ACTION="transfer" NEW_ADMIN="NewAdminWalletAddress" npx tsx sharing-admin.ts
```

```bash title="Freeze"
MINT="YourCoinMint…hub" TRADER="AdminWalletAddress" ACTION="freeze" npx tsx sharing-admin.ts
```

</CodeGroup>

Replace `YourCoinMint…hub` with a Sharing coin's mint, `AdminWalletAddress` with the vault's
admin, and the other addresses with your own. `BPS` lists each recipient's share in the same
order as `RECIPIENTS`. To send a change, use the admin's keypair: `SEND=1` and `KEYPAIR` in
place of `TRADER`.

The key lines: print the vault, then build the action, with any leaving recipient's wallet
passed along.

```ts title="sharing-admin.ts (key lines)" examples/sharing-admin.ts#key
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
```

A change by anyone but the admin is refused with `Unauthorized`, shares that do not add up to
`10000` with `AllocationsMustSumTo10000`, and any change to a frozen vault with
`SharingFrozen`.

```ts examples/sharing-admin.ts expandable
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
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/solana/examples/sharing-admin.ts)

The [Escape Fee reference](./reference/escape-fee.md) lists every account and error of these
instructions.
