// A coin created with a buy whitelist: reads who may buy, and lets the
// creator open trading to everyone (ACTION=open, one-way; it also closes the
// whitelist account and returns its rent), or reclaim the whitelist account's
// rent once trading is open or the coin has graduated (ACTION=close).
// Without ACTION it only reads. With one it simulates by default; SEND=1 with
// KEYPAIR signs and sends.
// Usage: MINT=<coin mint> npx tsx whitelist.ts
//    or: MINT=<coin mint> ACTION=open TRADER=<creator> npx tsx whitelist.ts
import { ComputeBudgetProgram, PublicKey } from "@solana/web3.js";
import { CURVE, checkNetwork, connection, curve, env, pda, readCoin, run, wallet } from "./escapehub.ts";

await checkNetwork();
const mint = new PublicKey(env("MINT"));
const { address: bondingCurve, state } = await readCoin(mint);
const whitelist = pda([Buffer.from("whitelist"), mint.toBuffer()], CURVE);

// #region key
console.log(`whitelist: ${["none: anyone may buy", "on: only the listed wallets and the creator may buy", "opened: anyone may buy"][state.whitelistMode]}`);
const info = await connection.getAccountInfo(whitelist);
if (info) {
  const list = curve.coder.accounts.decode<{ addresses: PublicKey[] }>("whitelist", info.data);
  for (const a of list.addresses) console.log(`  ${a.toBase58()}`);
}

const action = process.env.ACTION;
if (action === "open" || action === "close") {
  // Only the coin's creator signs either.
  const ix = await (action === "open" ? curve.methods.openAndCloseWhitelist() : curve.methods.closeWhitelist())
    .accountsStrict({
      bondingCurve,
      whitelist,
      creator: wallet(),
      eventAuthority: pda([Buffer.from("__event_authority")], CURVE),
      program: CURVE,
    })
    .instruction();
  await run(wallet(), [ComputeBudgetProgram.setComputeUnitLimit({ units: 30_000 }), ix]);
}
// #endregion key
console.log(`creator: ${state.creator.toBase58()}`);
