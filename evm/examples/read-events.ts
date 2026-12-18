// Reads a coin's events over a block range and decodes them with the ABIs:
// its creation (TokenCreated, TokenFeeRouting, WhitelistSet), its curve
// trades (Buy, Sell), graduation (Bonded, Migrated), WhitelistOpened, and its
// pool trades (the hook's SwapWithFee).
// Usage: NETWORK="base" TOKEN="0x…" FROM_BLOCK="61000000" TO_BLOCK="61300000" npx tsx read-events.ts
// Without FROM_BLOCK it starts 50000 blocks before TO_BLOCK, which defaults to
// the newest block. It only reads.
import { type Hex, decodeEventLog, pad } from "viem";
import { abis, checkChain, client, contracts, envAddress, network, readCoin } from "./escapehub.ts";

await checkChain();
const token = envAddress("TOKEN");
const { market } = await readCoin(token);
const latest = await client.getBlockNumber();
const to = process.env.TO_BLOCK ? BigInt(process.env.TO_BLOCK) : latest;
const from = process.env.FROM_BLOCK ? BigInt(process.env.FROM_BLOCK) : to - 50_000n;
const window = 50_000n; // the widest range Base's public endpoint accepts

// #region key
// The market's own events, the factory's events that name the coin in their
// first indexed topic, and the hook's events that name it in their second.
const coinTopic = pad(token.toLowerCase() as Hex);
const sources = [
  { address: market, abi: abis.market, topics: [] as (Hex | null)[] },
  { address: contracts.tokenFactory, abi: abis.tokenFactory, topics: [null, coinTopic] },
  { address: contracts.escapeFeeHook, abi: abis.hook, topics: [null, null, coinTopic] },
];
for (let start = from; start <= to; start += window) {
  const end = start + window - 1n < to ? start + window - 1n : to;
  for (const source of sources) {
    const logs = await client.request({
      method: "eth_getLogs",
      params: [{ address: source.address, topics: source.topics, fromBlock: `0x${start.toString(16)}`, toBlock: `0x${end.toString(16)}` }],
    });
    for (const log of logs) {
      let decoded;
      try {
        decoded = decodeEventLog({ abi: source.abi, data: log.data, topics: log.topics as [Hex, ...Hex[]] });
      } catch {
        // Not one of the ABI's events: the market's proxy announces its beacon
        // once, with the standard BeaconUpgraded event.
        continue;
      }
      console.log(`block ${BigInt(log.blockNumber!)}  ${decoded.eventName}`, decoded.args);
      console.log(`  ${network.explorer}/tx/${log.transactionHash}`);
    }
  }
}
// #endregion key
