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
