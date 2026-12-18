// Prints a coin's most recent Transfer events, newest first, by scanning back
// in windows the public endpoints accept.
// Usage: NETWORK="base" TOKEN="0x…" npx tsx recent-transfers.ts
// Optional: BLOCKS (how far back to look, default 1000000), TO_BLOCK (where
// to start looking back from, default the newest block), LIMIT (default 10).
import { TRANSFER_TOPIC, address, checkChain, formatUnits, network, readToken, rpc, topicAddress } from "./evm.ts";

const token = address("TOKEN");
const lookback = BigInt(process.env.BLOCKS ?? "1000000");
const limit = Number(process.env.LIMIT ?? "10");

type Log = { blockNumber: string; transactionHash: string; topics: string[]; data: string };

const latest = await checkChain();
const start = process.env.TO_BLOCK ? BigInt(process.env.TO_BLOCK) : latest;
const { symbol, decimals } = await readToken(token);
const found: Log[] = [];

// #region key
const oldest = start > lookback ? start - lookback : 0n;
for (let to = start; to >= oldest && found.length < limit; to -= network.logWindow) {
  const from = to - network.logWindow + 1n > oldest ? to - network.logWindow + 1n : oldest;
  const logs = await rpc<Log[]>("eth_getLogs", [{
    address: token,
    topics: [TRANSFER_TOPIC],
    fromBlock: "0x" + from.toString(16),
    toBlock: "0x" + to.toString(16),
  }]);
  found.push(...logs.reverse());
}
// #endregion key

if (found.length === 0) {
  console.log(`no Transfer events of ${symbol} in blocks ${oldest}–${start}: raise BLOCKS, or set TO_BLOCK, to look further back`);
}
for (const log of found.slice(0, limit)) {
  console.log(`block ${BigInt(log.blockNumber)}  ${formatUnits(BigInt(log.data), decimals)} ${symbol}`);
  console.log(`  from ${topicAddress(log.topics[1])} to ${topicAddress(log.topics[2])}`);
  console.log(`  ${network.explorer}/tx/${log.transactionHash}`);
}
