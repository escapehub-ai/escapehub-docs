// Reads a coin: its bonding curve, its price, and its pool once it graduates.
// Reads only: it builds no transaction.
// Usage: MINT=<coin mint> npx tsx read-coin.ts
import { PublicKey } from "@solana/web3.js";
import { TOKEN_2022_PROGRAM_ID, getMint } from "@solana/spl-token";
import { big, checkNetwork, connection, env, readCoin, readPool } from "./escapehub.ts";

await checkNetwork();
const mint = new PublicKey(env("MINT"));
const { address, state } = await readCoin(mint);
const { decimals } = await getMint(connection, mint, "confirmed", TOKEN_2022_PROGRAM_ID);
const solPerCoin = (lamports: bigint, baseUnits: bigint) =>
  (Number(lamports) / 1e9) / (Number(baseUnits) / 10 ** decimals);

console.log(`bonding curve:   ${address.toBase58()}`);
console.log(`creator:         ${state.creator.toBase58()}`);
console.log(`fee rates:       protocol ${state.protocolFeeBps} bps, creator ${state.creatorFeeBps} bps`);
console.log(`whitelist mode:  ${state.whitelistMode}`);

if (!state.isGraduated) {
  console.log(`tokens left:     ${big(state.tokenReserve)} base units (${decimals} decimals)`);
  console.log(`SOL held:        ${big(state.solReserve)} lamports`);
  console.log(`price:           ${solPerCoin(big(state.virtualSolReserve), big(state.virtualTokenReserve))} SOL per coin`);
} else {
  const pool = await readPool(mint);
  console.log(`graduated:       trades in pool ${pool.address.toBase58()}`);
  console.log(`pool reserves:   ${pool.quoteReserve} lamports, ${pool.baseReserve} base units`);
  console.log(`fee tier:        LP ${pool.tier.lpFeeCbps}, protocol ${pool.tier.protocolFeeCbps}, creator ${pool.tier.creatorFeeCbps} (centi-bps)`);
  console.log(`price:           ${solPerCoin(pool.quoteReserve, pool.baseReserve)} SOL per coin`);
}
