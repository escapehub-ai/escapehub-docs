// Cashback: every trade of a Cashback coin credits its trader with the
// creator fee, on the one Cashback ledger of the network. This reads what a
// wallet has earned and, when something is claimable, simulates the claim;
// SEND=1 and a PRIVATE_KEY send it. Claims are paid in ETH to the wallet that
// earned them.
// Usage: NETWORK="base" WALLET="0x…" npx tsx claim-cashback.ts
import { abis, actor, checkChain, client, contracts, execute, fmt } from "./escapehub.ts";

await checkChain();
const user = actor();

// #region key
const [accrued, claimed] = (await client.readContract({ address: contracts.cashback, abi: abis.cashback, functionName: "accountOf", args: [user] })) as readonly [bigint, bigint];
const claimable = accrued - claimed;
console.log(`earned:     ${fmt(accrued)} ETH`);
console.log(`claimed:    ${fmt(claimed)} ETH`);
console.log(`claimable:  ${fmt(claimable)} ETH`);

if (claimable > 0n) {
  await execute("claim", { address: contracts.cashback, abi: abis.cashback, functionName: "claim" });
}
// #endregion key
