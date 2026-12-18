---
title: "Events and errors"
description: "Follow EscapeHub activity from its events, and read why an instruction was refused."
---

## Events

The programs emit their events as self-CPI event instructions: an inner instruction from the
program to itself whose only account is its event authority (`["__event_authority"]`). Its
data is Anchor's 8-byte event-instruction tag (`e4 45 a5 2e 51 cb 9a 1d`), then the event's
8-byte discriminator, then the event's fields in Borsh. Read events from a confirmed
transaction's inner instructions and decode them with the IDL; program logs are not an event
source.

| Event | Program | Emitted when |
|---|---|---|
| `TokenCreated` | Escape Curve | A coin is created, with its starting reserves and fee rates |
| `TradeEvent` | Escape Curve | A buy or sell on a coin's curve |
| `GraduationEvent` | Escape Curve | A coin graduates: its pool and the pool's opening reserves |
| `RoutingConfigInitialized` | Escape Fee | A coin's creator-fee routing is recorded at creation |
| `CreatorFeeDeposited` | Escape Fee | A trade's creator fee is credited, on the curve or in the pool |
| `CashbackClaimed`, `SharingClaimed` | Escape Fee | Creator fees are claimed |
| `WhitelistCreated`, `WhitelistOpenedToPublic`, `WhitelistClosed` | Escape Curve | A coin is created with a whitelist, its creator opens it to everyone, or the whitelist account is closed |
| `AllocationsUpdated`, `SharingAdminTransferred`, `SharingAllocationsFrozen` | Escape Fee | A Sharing coin's recipient list is replaced, its admin role is handed over, or its vault is frozen |
| `EscapeSwapSwapEvent` | EscapeSwap | A swap in a coin's pool, with its fees, tier and price after |

The reference pages list every event and its fields:
[Escape Curve](./reference/escape-curve.md#events), [Escape Fee](./reference/escape-fee.md#events)
and [EscapeSwap](./reference/escapeswap.md#events).

`read-events.ts` prints the events of a coin's latest transactions. It only reads and needs no
key. It fetches each transaction over JSON-RPC, because some of a coin's transactions are v1
transactions, which `@solana/web3.js` 1.x cannot parse:

```bash
MINT="YourCoinMint…hub" npx tsx read-events.ts
```

Replace `YourCoinMint…hub` with the coin's mint. `LIMIT` sets how many transactions to read
(5 by default), and `ACCOUNT` reads another address's transactions, such as the coin's pool.

```ts examples/read-events.ts expandable
// Prints the EscapeHub events of a coin's latest transactions, decoded from
// their self-CPI event instructions. It reads the transactions of the coin's
// bonding curve; set ACCOUNT to the coin's pool to read its pool swaps.
// Reads only: it builds no transaction.
// Usage: MINT=<coin mint> [ACCOUNT=<address to scan>] [LIMIT=<transactions>] npx tsx read-events.ts
import { PublicKey } from "@solana/web3.js";
import { BN, CURVE, FEE, RPC_URL, SWAP, checkNetwork, connection, curve, env, fee, pda, swap, utils } from "./escapehub.ts";

await checkNetwork();

// Anchor's event-instruction tag: the first 8 bytes of every event instruction.
const EVENT_TAG = Buffer.from([0xe4, 0x45, 0xa5, 0x2e, 0x51, 0xcb, 0x9a, 0x1d]);
const programs = new Map([
  [CURVE.toBase58(), curve],
  [FEE.toBase58(), fee],
  [SWAP.toBase58(), swap],
]);

interface TransactionJson {
  meta: {
    err: unknown;
    innerInstructions?: { instructions: { programIdIndex: number; data: string }[] }[];
    loadedAddresses?: { writable: string[]; readonly: string[] };
  } | null;
  transaction: { message: { accountKeys: string[] } };
}

// Reads a transaction over JSON-RPC. Some of a coin's transactions are v1,
// which @solana/web3.js 1.x cannot parse; the node returns every version as JSON.
async function getTransaction(signature: string): Promise<TransactionJson | null> {
  const response = await fetch(RPC_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "getTransaction",
      params: [signature, { encoding: "json", maxSupportedTransactionVersion: 1, commitment: "confirmed" }],
    }),
  });
  const body = (await response.json()) as { result: TransactionJson | null };
  return body.result;
}

// Event fields as plain values: numbers in decimal, addresses in base58.
const plain = (value: unknown): unknown => {
  if (BN.isBN(value)) return (value as BN).toString();
  if (value instanceof PublicKey) return value.toBase58();
  if (Array.isArray(value)) return value.map(plain);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, plain(v)]));
  }
  return value;
};

const mint = new PublicKey(env("MINT"));
const scanned = process.env.ACCOUNT
  ? new PublicKey(process.env.ACCOUNT)
  : pda([Buffer.from("bonding-curve"), mint.toBuffer()], CURVE);
const limit = Number(process.env.LIMIT ?? "5");

for (const { signature } of await connection.getSignaturesForAddress(scanned, { limit })) {
  const tx = await getTransaction(signature);
  if (!tx?.meta || tx.meta.err) continue;
  // A v0 transaction's lookup-table accounts follow its static keys.
  const keys = [
    ...tx.transaction.message.accountKeys,
    ...(tx.meta.loadedAddresses?.writable ?? []),
    ...(tx.meta.loadedAddresses?.readonly ?? []),
  ];
  console.log(`transaction ${signature}`);
  for (const group of tx.meta.innerInstructions ?? []) {
    for (const ix of group.instructions) {
      const program = programs.get(keys[ix.programIdIndex]);
      const data = Buffer.from(utils.bytes.bs58.decode(ix.data));
      if (!program || !data.subarray(0, 8).equals(EVENT_TAG)) continue;
      // After the tag: the event's discriminator and its fields.
      const event = program.coder.events.decode(data.subarray(8).toString("base64"));
      if (event) console.log(`  ${event.name} ${JSON.stringify(plain(event.data))}`);
    }
  }
}
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/solana/examples/read-events.ts)

To find a coin's creation, its curve trades and its graduation, scan its bonding curve's
address. To find a pool's swaps, scan the pool's address.

## Errors

A refused instruction fails the transaction with the program's error code, reported as
`{"InstructionError": [index, {"Custom": code}]}`: `index` is the instruction's position in
the transaction, and `code` is the error of the program that instruction called. Look the code
up in that program's reference: [Escape Curve](./reference/escape-curve.md#errors),
[Escape Fee](./reference/escape-fee.md#errors), [EscapeSwap](./reference/escapeswap.md#errors).

The errors a trader meets most:

| Program | Code | Name | Meaning |
|---|---|---|---|
| Escape Curve | 6019 | `SlippageExceeded` | The trade would give less than its minimum |
| Escape Curve | 6020 | `Paused` | The global stop is set |
| Escape Curve | 6021 | `AlreadyGraduated` | The coin trades in its pool now |
| Escape Curve | 6025 | `NotWhitelisted` | The coin's whitelist does not list the buyer |
| EscapeSwap | 6001 | `ExceededSlippage` | The swap would give less than its minimum, or cost more than its maximum |
| EscapeSwap | 6034 | `GloballyPaused` | The global stop is set |
| Escape Fee | 6008 | `NothingToClaim` | There is nothing to claim |

When creating a coin or managing it:

| Program | Code | Name | Meaning |
|---|---|---|---|
| Escape Curve | 6000 | `Unauthorized` | A whitelist instruction is not signed by the coin's creator |
| Escape Curve | 6029 | `WhitelistNotClosable` | The whitelist still gates buys, so its account cannot be closed yet |
| Escape Curve | 6035–6038 | `CreatorSignatureMissing`, `CreatorSignatureMalformed`, `CreatorSignatureWrongSigner`, `CreatorSignatureMismatch` | A staged launch's creator signature is missing, not in the standard layout, signed by another key, or over other text |
| Escape Fee | 6000 | `Unauthorized` | The signer is not the coin's Sharing admin |
| Escape Fee | 6004 | `AllocationsMustSumTo10000` | The shares do not add up to `10000` |
| Escape Fee | 6016 | `SharingFrozen` | The coin's Sharing vault is frozen |

A first purchase that loses the race to create a staged coin fails with the System program's
error `0`, `{"Custom": 0}`: the coin's accounts already exist. See
[Create a coin](./create-coin.md#the-first-purchase).
