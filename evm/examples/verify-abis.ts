// Checks seven of the published ABIs against the chain: TokenFactory,
// BondingCurveMarket, EscapeSwapRouter, EscapeFeeHook, FeeSplitter, Cashback
// and ClaimRouter. For each it reads the implementation the chain runs now,
// checks that it is the one abi/v1/manifest.json names, and checks that the
// deployed code holds each ABI function's selector the way a dispatcher
// compares it: a pattern match on the bytecode, not a call. EscapeToken.json
// and UniswapV4Quoter.json are not checked. A failure means the contracts
// changed since these files were made.
// Usage: NETWORK="base" npx tsx verify-abis.ts
import { readFileSync } from "node:fs";
import { type Abi, type Address, type Hex, getAddress, toFunctionSelector } from "viem";
import { abis, checkChain, client, contracts, network } from "./escapehub.ts";

await checkChain();
type Entry = { address: string; proxy: string; beacon?: string; implementation?: string };
const manifest = JSON.parse(readFileSync(new URL("../abi/v1/manifest.json", import.meta.url), "utf8")) as {
  networks: Record<string, { chainId: number; contracts: Record<string, Entry> }>;
};
const entries = Object.values(manifest.networks).find((n) => n.chainId === network.chainId)!.contracts;
const abiOf: Record<string, Abi> = {
  TokenFactory: abis.tokenFactory, EscapeFeeHook: abis.hook, EscapeSwapRouter: abis.router,
  Cashback: abis.cashback, ClaimRouter: abis.claimRouter, BondingCurveMarket: abis.market, FeeSplitter: abis.splitter,
};
const IMPLEMENTATION_SLOT = "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc";
const word = (h: Hex) => getAddress(`0x${h.slice(-40)}`);
// The PUSH instruction a dispatcher compares a selector with: PUSH4, or a
// shorter PUSH when the selector starts with zero bytes.
const push = (selector: Hex) => {
  const digits = selector.slice(2).replace(/^(00)+/, "");
  return (0x5f + digits.length / 2).toString(16) + digits;
};
let failures = 0;

// #region key
for (const [name, entry] of Object.entries(entries)) {
  if (!abiOf[name]) continue;
  let code: Address;
  if (entry.proxy === "ERC-1967") {
    code = word((await client.getStorageAt({ address: entry.address as Address, slot: IMPLEMENTATION_SLOT }))!);
  } else if (entry.proxy === "beacon") {
    const beacon = word((await client.call({ to: contracts.tokenFactory, data: toFunctionSelector(name === "FeeSplitter" ? "feeSplitterBeacon()" : "marketBeacon()") })).data!);
    code = word((await client.call({ to: beacon, data: toFunctionSelector("implementation()") })).data!);
  } else {
    code = getAddress(entry.address);
  }
  const moved = entry.implementation && getAddress(entry.implementation) !== code;
  const bytecode = (await client.getCode({ address: code })) ?? "0x";
  const missing = abiOf[name]
    .filter((item) => item.type === "function")
    .map((item) => toFunctionSelector(item as Parameters<typeof toFunctionSelector>[0]))
    .filter((selector) => !bytecode.includes(push(selector)));
  const ok = !moved && missing.length === 0;
  if (!ok) failures++;
  console.log(`${ok ? "ok  " : "FAIL"} ${name.padEnd(20)} ${code}${moved ? " (not the manifest's implementation)" : ""}${missing.length ? ` missing ${missing.join(" ")}` : ""}`);
}
// #endregion key
process.exit(failures === 0 ? 0 : 1);
