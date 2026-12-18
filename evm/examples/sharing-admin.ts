// The Sharing admin of a coin (its creator until handed over) controls who
// shares its creator fee: set the recipients and their shares, hand the role
// to another wallet, or freeze the list for good. Without ACTION this only
// reads; an ACTION is simulated, and SEND=1 and the admin's PRIVATE_KEY send it.
// Usage: NETWORK="base" TOKEN="0x…" npx tsx sharing-admin.ts            (read)
//        … ACTION="set" RECIPIENTS="0x…,0x…" BPS="7000,3000" WALLET="0x…admin"
//        … ACTION="transfer" NEW_ADMIN="0x…" WALLET="0x…admin"
//        … ACTION="freeze" WALLET="0x…admin"
import { abis, checkChain, client, env, envAddress, envAddresses, execute, readCoin } from "./escapehub.ts";

await checkChain();
const token = envAddress("TOKEN");
const { state } = await readCoin(token);
if (state.feeRouting !== 1) throw new Error(`${token} is a Cashback coin: it has no Sharing admin`);
const splitter = state.feeDestination;

// #region key
const read = <T>(functionName: string) => client.readContract({ address: splitter, abi: abis.splitter, functionName }) as Promise<T>;
const [recipients, bps] = await read<readonly [readonly string[], readonly bigint[]]>("getAllocations");
console.log(`admin:   ${await read<string>("owner")}`);
console.log(`frozen:  ${await read<boolean>("frozen")}`);
recipients.forEach((r, i) => console.log(`  ${r}  ${Number(bps[i]) / 100}%`));

switch (process.env.ACTION) {
  case "set": {
    // Up to 10 distinct recipients; the shares are basis points summing to 10000.
    const next = envAddresses("RECIPIENTS");
    const shares = env("BPS").split(",").map((s) => BigInt(s.trim()));
    await execute("updateAllocations", { address: splitter, abi: abis.splitter, functionName: "updateAllocations", args: [next, shares] });
    break;
  }
  case "transfer":
    await execute("transferOwnership", { address: splitter, abi: abis.splitter, functionName: "transferOwnership", args: [envAddress("NEW_ADMIN")] });
    break;
  case "freeze":
    // One-way: no later change of recipients, shares or admin.
    await execute("freezeAllocations", { address: splitter, abi: abis.splitter, functionName: "freezeAllocations" });
    break;
}
// #endregion key
