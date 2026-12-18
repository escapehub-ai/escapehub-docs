---
title: "Creator fees and claims"
description: "Where each trade's creator fee goes on Base and Robinhood Chain, Cashback or Sharing, and how traders and recipients claim it."
---

Every trade of an EscapeHub coin, on its curve or in its pool, pays a creator fee. It goes one
of two ways, chosen when the coin is created and fixed for good. The coin's market records the
choice in `getCurveState()`: `feeRouting` and `feeDestination`.

| Routing | `feeRouting` | Where the fee goes | Who claims it |
|---|---|---|---|
| Cashback | `0` | The network's one `Cashback` contract, credited to the trader who paid it | Anyone can submit a trader's claim; the ETH always goes to the trader |
| Sharing | `1` | The coin's own `FeeSplitter` (the `feeDestination`), divided between its recipients by their shares | Each recipient claims their own balance |

Claims are paid in ETH, and they keep working while the
[global stop](./guide.md#the-global-stop) is set.

<Note>
The code is the EVM [integration kit](./quickstart.md#the-integration-kit). Each script on this
page reads first. `claim-cashback.ts` and `claim-sharing.ts` then simulate a claim when there
is something to claim, and `sharing-admin.ts` simulates the change an `ACTION` names. Nothing
is sent unless you set `SEND=1` and a `PRIVATE_KEY`; the script then sends the transaction once
its simulation succeeds.
</Note>

## Cashback

Each trade of a Cashback coin credits its trader in the network's `Cashback` contract and
emits `CashbackCredited`. The contract keeps one account per user, over every Cashback coin
they traded:

- `accountOf(user)` returns `(accrued, claimed)`: what the user has earned, and claimed, in
  total.
- `claimable(user)` returns the difference.
- `claim()` pays the caller's claimable ETH to the caller.
- `claimFor(user)` can be sent by anyone, and pays the user's claimable ETH to the user. A
  service can settle cashback for its users this way.

Each claim emits `CashbackClaimed`. A claim with nothing to pay reverts with `NothingToClaim`.

```bash
NETWORK="base" WALLET="0xYourWalletAddress" npx tsx claim-cashback.ts
```

Replace `0xYourWalletAddress` with the wallet that earned the cashback. It prints the wallet's
account, for example:

```text
earned:     0.000347200004402634 ETH
claimed:    0 ETH
claimable:  0.000347200004402634 ETH
```

and, when something is claimable, simulates the claim (or, with `SEND=1` and a `PRIVATE_KEY`,
sends it).

```ts title="claim-cashback.ts (key lines)" examples/claim-cashback.ts#key
const [accrued, claimed] = (await client.readContract({ address: contracts.cashback, abi: abis.cashback, functionName: "accountOf", args: [user] })) as readonly [bigint, bigint];
const claimable = accrued - claimed;
console.log(`earned:     ${fmt(accrued)} ETH`);
console.log(`claimed:    ${fmt(claimed)} ETH`);
console.log(`claimable:  ${fmt(claimable)} ETH`);

if (claimable > 0n) {
  await execute("claim", { address: contracts.cashback, abi: abis.cashback, functionName: "claim" });
}
```

```ts examples/claim-cashback.ts expandable
// Cashback: every trade of a Cashback coin credits its trader with the
// creator fee, on the one Cashback ledger of the network. This reads what a
// wallet has earned and, when something is claimable, simulates the claim;
// SEND=1 and a PRIVATE_KEY send it. Claims are paid in ETH to the wallet that
// earned them.
// Usage: NETWORK="base" WALLET="0x…" npx tsx claim-cashback.ts
import { abis, actor, checkChain, client, contracts, execute, fmt } from "./escapehub.ts";

await checkChain();
const user = actor();

// #region key
const [accrued, claimed] = (await client.readContract({ address: contracts.cashback, abi: abis.cashback, functionName: "accountOf", args: [user] })) as readonly [bigint, bigint];
const claimable = accrued - claimed;
console.log(`earned:     ${fmt(accrued)} ETH`);
console.log(`claimed:    ${fmt(claimed)} ETH`);
console.log(`claimable:  ${fmt(claimable)} ETH`);

if (claimable > 0n) {
  await execute("claim", { address: contracts.cashback, abi: abis.cashback, functionName: "claim" });
}
// #endregion key
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/examples/claim-cashback.ts)

## Sharing

Each Sharing coin has its own `FeeSplitter`, the `feeDestination` of its market's curve state.
It lists up to 10 recipients, each with a share in basis points (the shares add up to 10,000).
When the coin is created, its creator is the only recipient, with the whole share.

Every creator fee the splitter receives is divided between the recipients at once (the last
recipient in the list takes the rounding remainder), and the splitter emits `Accrued`. Each
recipient then claims their own balance:

- `claimable(recipient)` returns a recipient's balance.
- `claim()` pays the caller's balance to the caller, and emits `Claimed`.
- `ClaimRouter.claimAll(splitters)` claims the caller's balance from several splitters in one
  transaction. Each splitter pays only its own recipients.

A claim with nothing to pay reverts with `NothingToClaim`.

```bash
NETWORK="base" TOKENS="0xFirstCoinAddress,0xSecondCoinAddress" WALLET="0xYourWalletAddress" npx tsx claim-sharing.ts
```

Replace the coin addresses with one or more Sharing coins, separated by commas, and
`0xYourWalletAddress` with the recipient's wallet. The script reads the recipient's balance on
each coin, then simulates the claim: from the coin's splitter when one coin owes a balance,
through `ClaimRouter.claimAll` when several do.

```ts title="claim-sharing.ts (key lines)" examples/claim-sharing.ts#key
// A Sharing coin's fee destination is its fee splitter.
const withShare: Address[] = [];
for (const token of tokens) {
  const { state } = await readCoin(token);
  if (state.feeRouting !== 1) throw new Error(`${token} is a Cashback coin: its creator fees go to traders`);
  const splitter = state.feeDestination;
  const owed = (await client.readContract({ address: splitter, abi: abis.splitter, functionName: "claimable", args: [recipient] })) as bigint;
  console.log(`${token}: ${fmt(owed)} ETH claimable from splitter ${splitter}`);
  if (owed > 0n) withShare.push(splitter);
}

if (withShare.length === 1) {
  await execute("claim", { address: withShare[0], abi: abis.splitter, functionName: "claim" });
} else if (withShare.length > 1) {
  // ClaimRouter claims each splitter for the caller; each pays only its own recipients.
  await execute("claimAll", { address: contracts.claimRouter, abi: abis.claimRouter, functionName: "claimAll", args: [withShare] });
}
```

```ts examples/claim-sharing.ts expandable
// Sharing: each Sharing coin has its own fee splitter, which divides the
// creator fee between up to 10 recipients. This reads a recipient's share on
// one or more coins and simulates the claim: from the splitter when one coin
// owes a share, in one transaction through ClaimRouter when several do.
// SEND=1 and a PRIVATE_KEY send it.
// Usage: NETWORK="base" TOKENS="0x…,0x…" WALLET="0x…" npx tsx claim-sharing.ts
import { type Address } from "viem";
import { abis, actor, checkChain, client, contracts, envAddresses, execute, fmt, readCoin } from "./escapehub.ts";

await checkChain();
const tokens = envAddresses("TOKENS");
if (tokens.length === 0) throw new Error("set TOKENS: one or more Sharing coins");
const recipient = actor();

// #region key
// A Sharing coin's fee destination is its fee splitter.
const withShare: Address[] = [];
for (const token of tokens) {
  const { state } = await readCoin(token);
  if (state.feeRouting !== 1) throw new Error(`${token} is a Cashback coin: its creator fees go to traders`);
  const splitter = state.feeDestination;
  const owed = (await client.readContract({ address: splitter, abi: abis.splitter, functionName: "claimable", args: [recipient] })) as bigint;
  console.log(`${token}: ${fmt(owed)} ETH claimable from splitter ${splitter}`);
  if (owed > 0n) withShare.push(splitter);
}

if (withShare.length === 1) {
  await execute("claim", { address: withShare[0], abi: abis.splitter, functionName: "claim" });
} else if (withShare.length > 1) {
  // ClaimRouter claims each splitter for the caller; each pays only its own recipients.
  await execute("claimAll", { address: contracts.claimRouter, abi: abis.claimRouter, functionName: "claimAll", args: [withShare] });
}
// #endregion key
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/examples/claim-sharing.ts)

## The Sharing admin

The Sharing admin is the splitter's owner, the coin's creator at first. It controls who shares
the creator fee:

| Function | What it does |
|---|---|
| `updateAllocations(recipients, bps)` | Replaces the recipients and their shares. Up to 10 distinct recipients, each with a share above zero, the shares adding up to 10,000 |
| `transferOwnership(newOwner)` | Hands the role to another wallet, in one step: it takes effect at once |
| `freezeAllocations()` | Freezes the recipients for good. Afterwards `updateAllocations` and `transferOwnership` revert with `Frozen` |

`getAllocations()`, `owner()` and `frozen()` read the splitter. Anyone but the owner is refused
with `NotOwner`; shares that do not add up to 10,000 with `InvalidBpsSum`; more than 10
recipients with `TooManyRecipients`. Recipients keep claiming their balances whether or not
the splitter is frozen.

<Tabs>
<Tab title="Read">

```bash
NETWORK="base" TOKEN="0xCoinAddress" npx tsx sharing-admin.ts
```

For a coin whose creator is still the only recipient, it prints:

```text
admin:   0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC
frozen:  false
  0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC  100%
```

</Tab>
<Tab title="Set recipients">

```bash
NETWORK="base" TOKEN="0xCoinAddress" ACTION="set" RECIPIENTS="0xFirstRecipient,0xSecondRecipient" BPS="7000,3000" WALLET="0xAdminWalletAddress" npx tsx sharing-admin.ts
```

`BPS` lists each recipient's share in basis points, in the same order as `RECIPIENTS`.

</Tab>
<Tab title="Hand over">

```bash
NETWORK="base" TOKEN="0xCoinAddress" ACTION="transfer" NEW_ADMIN="0xNewAdminAddress" WALLET="0xAdminWalletAddress" npx tsx sharing-admin.ts
```

</Tab>
<Tab title="Freeze">

```bash
NETWORK="base" TOKEN="0xCoinAddress" ACTION="freeze" WALLET="0xAdminWalletAddress" npx tsx sharing-admin.ts
```

</Tab>
</Tabs>

Replace `0xCoinAddress` with a Sharing coin's address, `0xAdminWalletAddress` with the
splitter's owner, and the other addresses with the wallets you mean. Without `ACTION`, the
script only reads.

```ts title="sharing-admin.ts (key lines)" examples/sharing-admin.ts#key
const read = <T>(functionName: string) => client.readContract({ address: splitter, abi: abis.splitter, functionName }) as Promise<T>;
const [recipients, bps] = await read<readonly [readonly string[], readonly bigint[]]>("getAllocations");
console.log(`admin:   ${await read<string>("owner")}`);
console.log(`frozen:  ${await read<boolean>("frozen")}`);
recipients.forEach((r, i) => console.log(`  ${r}  ${Number(bps[i]) / 100}%`));

switch (process.env.ACTION) {
  case "set": {
    // Up to 10 distinct recipients; the shares are basis points summing to 10000.
    const next = envAddresses("RECIPIENTS");
    const shares = env("BPS").split(",").map((s) => BigInt(s.trim()));
    await execute("updateAllocations", { address: splitter, abi: abis.splitter, functionName: "updateAllocations", args: [next, shares] });
    break;
  }
  case "transfer":
    await execute("transferOwnership", { address: splitter, abi: abis.splitter, functionName: "transferOwnership", args: [envAddress("NEW_ADMIN")] });
    break;
  case "freeze":
    // One-way: no later change of recipients, shares or admin.
    await execute("freezeAllocations", { address: splitter, abi: abis.splitter, functionName: "freezeAllocations" });
    break;
}
```

```ts examples/sharing-admin.ts expandable
// The Sharing admin of a coin (its creator until handed over) controls who
// shares its creator fee: set the recipients and their shares, hand the role
// to another wallet, or freeze the list for good. Without ACTION this only
// reads; an ACTION is simulated, and SEND=1 and the admin's PRIVATE_KEY send it.
// Usage: NETWORK="base" TOKEN="0x…" npx tsx sharing-admin.ts            (read)
//        … ACTION="set" RECIPIENTS="0x…,0x…" BPS="7000,3000" WALLET="0x…admin"
//        … ACTION="transfer" NEW_ADMIN="0x…" WALLET="0x…admin"
//        … ACTION="freeze" WALLET="0x…admin"
import { abis, checkChain, client, env, envAddress, envAddresses, execute, readCoin } from "./escapehub.ts";

await checkChain();
const token = envAddress("TOKEN");
const { state } = await readCoin(token);
if (state.feeRouting !== 1) throw new Error(`${token} is a Cashback coin: it has no Sharing admin`);
const splitter = state.feeDestination;

// #region key
const read = <T>(functionName: string) => client.readContract({ address: splitter, abi: abis.splitter, functionName }) as Promise<T>;
const [recipients, bps] = await read<readonly [readonly string[], readonly bigint[]]>("getAllocations");
console.log(`admin:   ${await read<string>("owner")}`);
console.log(`frozen:  ${await read<boolean>("frozen")}`);
recipients.forEach((r, i) => console.log(`  ${r}  ${Number(bps[i]) / 100}%`));

switch (process.env.ACTION) {
  case "set": {
    // Up to 10 distinct recipients; the shares are basis points summing to 10000.
    const next = envAddresses("RECIPIENTS");
    const shares = env("BPS").split(",").map((s) => BigInt(s.trim()));
    await execute("updateAllocations", { address: splitter, abi: abis.splitter, functionName: "updateAllocations", args: [next, shares] });
    break;
  }
  case "transfer":
    await execute("transferOwnership", { address: splitter, abi: abis.splitter, functionName: "transferOwnership", args: [envAddress("NEW_ADMIN")] });
    break;
  case "freeze":
    // One-way: no later change of recipients, shares or admin.
    await execute("freezeAllocations", { address: splitter, abi: abis.splitter, functionName: "freezeAllocations" });
    break;
}
// #endregion key
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/examples/sharing-admin.ts)
