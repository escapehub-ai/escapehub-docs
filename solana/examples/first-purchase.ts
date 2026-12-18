// Step 2 of a staged launch: the first purchase creates the signed coin and
// buys it in one instruction. Anyone can make it, paying for the coin's
// accounts; the creator's signature rides in an Ed25519 instruction placed
// last. Of two racing first buyers one creates the coin; the other's
// transaction fails and buys nothing. Simulates by default; SEND=1 with
// KEYPAIR signs and sends.
// Usage: LAUNCH="launch.json" BUY_LAMPORTS=<SOL in, in lamports> TRADER=<buyer> npx tsx first-purchase.ts
import { readFileSync } from "node:fs";
import { ComputeBudgetProgram, PublicKey, SYSVAR_INSTRUCTIONS_PUBKEY } from "@solana/web3.js";
import {
  BN, CURVE, SOLANA_NETWORK, buyAccounts, checkNetwork, creatorSignatureInstruction, curve, env, feeVaultOf, findStagedMint,
  launchCurve, launchMessage, quoteBuy, routingArg, run, wallet, withSlippage, type FeeRouting,
} from "./escapehub.ts";

await checkNetwork();

const file = JSON.parse(readFileSync(env("LAUNCH"), "utf8")) as {
  network: string; creator: string; name: string; symbol: string; uri: string; routing: FeeRouting; nonce: string; mint: string; signature: string;
};
if (file.network !== SOLANA_NETWORK) throw new Error(`the launch was signed for ${file.network}, not ${SOLANA_NETWORK}`);
const launch = { creator: new PublicKey(file.creator), name: file.name, symbol: file.symbol, uri: file.uri, routing: file.routing };
const buyer = wallet();
const solAmount = BigInt(env("BUY_LAMPORTS"));
const slippageBps = Number(process.env.SLIPPAGE_BPS ?? "100");

// #region key
const { mint, nonce } = await findStagedMint(launch);
if (!mint.equals(new PublicKey(file.mint))) throw new Error("the launch file's mint does not match its details");
const quote = quoteBuy(await launchCurve(), solAmount);

const { buyer: _buyer, buyerTokenAccount, whitelist: _whitelist, ...accounts } = await buyAccounts(mint, buyer, launch.routing, false);
const firstPurchase = await curve.methods
  .createStagedAndBuy({
    creator: launch.creator,
    name: launch.name,
    symbol: launch.symbol,
    uri: launch.uri,
    feeRouting: routingArg(launch.routing),
    nonce: new BN(nonce.toString()),
    solAmount: new BN(solAmount.toString()),
    minTokensOut: new BN(withSlippage(quote.tokensOut, slippageBps).toString()),
  })
  .accountsStrict({
    ...accounts,
    payer: buyer,
    buyerTokenAccount,
    feeVault: launch.routing === "sharing" ? feeVaultOf(mint) : CURVE,
    instructionsSysvar: SYSVAR_INSTRUCTIONS_PUBKEY,
  })
  .instruction();

// The creator's signature over the exact launch text: the LAST instruction.
const signature = Buffer.from(file.signature, "base64");
const creatorSignature = creatorSignatureInstruction(launch.creator, launchMessage(launch, mint), signature);
// #endregion key

console.log(`first purchase of ${mint.toBase58()}: ${quote.tokensOut} base units for ${solAmount} lamports`);
await run(buyer, [
  ComputeBudgetProgram.setComputeUnitLimit({ units: quote.completesCurve ? 700_000 : 450_000 }),
  firstPurchase,
  creatorSignature,
]);
