---
title: "ABIs"
description: "The versioned ABI files of EscapeHub's EVM contracts, the manifest that ties them to the deployed code, and how to check them against the chain."
---

The ABIs of EscapeHub's EVM contracts are published in
[`evm/abi/v1`](https://github.com/escapehub-ai/escapehub-docs/tree/main/evm/abi/v1) of this
documentation's repository. Each file is a plain JSON ABI array, with no bytecode and no
source. The integration kit reads them (see `escapehub.ts` in the
[shared code](./quickstart.md#shared-code)), and any library that takes a JSON ABI can use
them.

The files come from a release build whose runtime code matches the deployed implementations
byte for byte on Base and on Robinhood Chain.

## The files

| File | Contract | Where it lives |
|---|---|---|
| `TokenFactory.json` | `TokenFactory` | One per network, on the network's page |
| `BondingCurveMarket.json` | A coin's market | One per coin: the factory's `tokenToMarket(coin)` |
| `EscapeToken.json` | A coin | The coin's address |
| `EscapeSwapRouter.json` | `EscapeSwapRouter` | One per network |
| `EscapeFeeHook.json` | `EscapeFeeHook` | One per network |
| `FeeSplitter.json` | A Sharing coin's fee splitter | One per Sharing coin: its market's `feeDestination` |
| `Cashback.json` | `Cashback` | One per network |
| `ClaimRouter.json` | `ClaimRouter` | One per network |
| `UniswapV4Quoter.json` | Uniswap's V4 Quoter | One per network, in the manifest |
| `manifest.json` | The manifest, below | |

Each file holds the part of the contract an integration uses: what a wallet, a coin's creator
or a Sharing coin's admin calls, the reads they need, the events those calls emit and the
errors they can meet. The functions reserved for EscapeHub's own authority (the global stop,
code upgrades, the treasury and the fee table), initializers, configuration reads, and calls
that only EscapeHub's contracts or Uniswap's PoolManager make are not in the files. Neither is
`FeeController`, which no integration calls. The errors a stop causes are in the files:
`ContractPaused`, which a stopped creation or curve trade reverts with directly, and
`TradingPaused`, which the hook raises for a pool swap or quote. Uniswap v4 delivers a hook's
error inside its own `WrappedError` (the Quoter inside `UnexpectedRevertBytes`), so decode the
data inside: the kit's `decodeRevert` does.

`UniswapV4Quoter.json` is Uniswap's own interface, cut to the one function the examples call,
`quoteExactInputSingle`. EscapeHub's contract addresses are on the [Base](./base.md) and
[Robinhood Chain](./robinhood.md) pages; the Quoter's are in the manifest.

To fetch a file without cloning the repository:

```bash
curl -sSLO "https://raw.githubusercontent.com/escapehub-ai/escapehub-docs/main/evm/abi/v1/TokenFactory.json"
```

## The manifest

`manifest.json` ties the files to the deployed code:

| Field | Meaning |
|---|---|
| `version` | The folder's version, `v1` |
| `build` | The compiler settings of the release build: `compiler`, `viaIR`, `optimizerRuns`, `evmVersion` |
| `files` | Each ABI file's SHA-256 digest |
| `networks` | For `base` and `robinhood`: the `chainId`, and for each contract its `address`, its `proxy` kind and the `implementation` these ABIs match |

The `proxy` kind is one of:

- `ERC-1967`: a proxy at `address` that runs the code of `implementation`. `TokenFactory`,
  `EscapeFeeHook`, `EscapeSwapRouter` and `Cashback`.
- `beacon`: one proxy per coin (`address` reads `one per coin`), all pointing at one `beacon`,
  which names the `implementation` they run. Every coin's `BondingCurveMarket` and every
  Sharing coin's `FeeSplitter`.
- `none`: fixed code. `ClaimRouter`, every coin (`EscapeToken`), and the V4 Quoter, whose
  `publisher` is Uniswap.

## Versions

A change to any implementation's interface gets a new folder, `v2`. The `v1` folder stays as
it is, for the interface it describes. Because the proxies can be upgraded (see
[Upgradeability](./guide.md#upgradeability)), check the files against the chain before you
rely on them.

## Check the ABIs against the chain

```bash
NETWORK="base" npx tsx verify-abis.ts
```

Set `NETWORK="robinhood"` to check Robinhood Chain. The script checks seven of the files:
those of `TokenFactory`, `BondingCurveMarket`, `EscapeSwapRouter`, `EscapeFeeHook`,
`FeeSplitter`, `Cashback` and `ClaimRouter`. For each, it reads the code the chain runs now:
the implementation slot of an ERC-1967 proxy, the beacon's `implementation()` for the markets
and fee splitters, or the contract itself for `ClaimRouter`. It finds the two beacons through
the factory's `marketBeacon()` and `feeSplitterBeacon()`, which are not in the published files,
so it calls them by selector. It then checks two things:

1. the implementation is the one the manifest names;
2. the code contains each function's selector in the form a contract's dispatcher compares
   it with. This is a pattern match on the bytecode, not a call of each function.

It does not check `EscapeToken.json` (each coin is its own contract, with no address in the
manifest) or `UniswapV4Quoter.json` (Uniswap's). A selector match does not check a function's
return types, and events and errors are not checked.

It prints one line per contract, starting with `ok` or `FAIL`, followed by the contract's name
and the address of the code it checked. A `FAIL` line says what differs, and the script exits
with status 1. A failure means the contracts changed after these files were made: check this
repository for updated files.

```ts title="verify-abis.ts (key lines)" examples/verify-abis.ts#key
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
```

```ts examples/verify-abis.ts expandable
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
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/examples/verify-abis.ts)
