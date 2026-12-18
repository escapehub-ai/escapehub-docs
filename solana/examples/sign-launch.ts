// Step 1 of a staged launch: the creator signs the coin's details off chain,
// for free. Whoever makes the first purchase creates the coin (step 2,
// first-purchase.ts); the creator stays its creator. The signature is valid
// on one network only: the one SOLANA_NETWORK names. Signs offline: it reads
// nothing from the chain, needs no RPC endpoint, and sends nothing.
// Usage: KEYPAIR=<creator keypair file> NAME="My Coin" SYMBOL="MYC" URI="https://…/coin.json" OUT="launch.json" npx tsx sign-launch.ts
// Optional: FEE_ROUTING=cashback|sharing (default cashback).
import { writeFileSync } from "node:fs";
import { SOLANA_NETWORK, env, findStagedMint, launchMessage, signMessage, signer, signerSeed, type FeeRouting } from "./escapehub.ts";

if (!signer || !signerSeed) throw new Error("set KEYPAIR to the creator's keypair file: the creator signs the launch");
const routing = (process.env.FEE_ROUTING ?? "cashback") as FeeRouting;

// #region key
const launch = { creator: signer.publicKey, name: env("NAME"), symbol: env("SYMBOL"), uri: env("URI"), routing };
// The staged mint commits to the network, the creator and every detail.
const { mint, nonce } = await findStagedMint(launch);
// The creator signs the exact launch text, which names that mint.
const message = launchMessage(launch, mint);
const signature = signMessage(signerSeed, message);
// #endregion key

writeFileSync(env("OUT"), JSON.stringify({
  network: SOLANA_NETWORK,
  creator: launch.creator.toBase58(),
  name: launch.name,
  symbol: launch.symbol,
  uri: launch.uri,
  routing,
  nonce: nonce.toString(),
  mint: mint.toBase58(),
  signature: signature.toString("base64"),
}, null, 2) + "\n");
console.log(`signed:\n${message.toString("utf8")}`);
console.log(`mint ${mint.toBase58()} (not on chain until the first purchase); written to ${env("OUT")}`);
