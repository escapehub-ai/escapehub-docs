// A coin created with a buy whitelist: reads who may buy, and lets the
// creator open trading to everyone. Opening is one-way. ACTION="open"
// simulates openTrading; SEND=1 and the creator's PRIVATE_KEY send it.
// Usage: NETWORK="base" TOKEN="0x…" npx tsx whitelist.ts
//    or: NETWORK="base" TOKEN="0x…" ACTION="open" WALLET="0x…creator" npx tsx whitelist.ts
import { abis, checkChain, client, envAddress, execute, readCoin } from "./escapehub.ts";

await checkChain();
const token = envAddress("TOKEN");
const { market, state } = await readCoin(token);

// #region key
const mode = (await client.readContract({ address: market, abi: abis.market, functionName: "whitelistMode" })) as number;
const list = (await client.readContract({ address: market, abi: abis.market, functionName: "getWhitelist" })) as readonly string[];
console.log(`whitelist: ${["none: anyone may buy", "on: only the listed wallets and the creator may buy", "opened: anyone may buy"][mode]}`);
for (const wallet of list) console.log(`  ${wallet}`);

if (process.env.ACTION === "open") {
  // Only the coin's creator may open trading, and only while it is gated.
  await execute("openTrading", { address: market, abi: abis.market, functionName: "openTrading" });
}
// #endregion key

console.log(`creator:   ${state.creator}`);
