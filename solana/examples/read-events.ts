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
