---
title: "Supported flows"
description: "What you can do on Solana, Base and Robinhood Chain, the example that shows each flow, and the limits of the testing behind it."
---

Use this page to check what each network supports before you build on it, and to find the
example that shows each flow. Every flow EscapeHub runs on chain has an example, except the
two marked "Not in the examples".

## Flows

"Supported" means the flow works on that network and its example ran end to end, including
the refusals its guide describes.

| Flow | Example | Solana | Base | Robinhood Chain |
| --- | --- | --- | --- | --- |
| Check the network and read a coin's supply and a balance | `check-chain`, `read-token` (TypeScript and Go) | Not applicable | Supported | Supported |
| Recent Transfer events | `recent-transfers` | Not applicable | Supported | Supported |
| Read a coin, its curve and its pool | `read-coin` | Supported | Supported | Supported |
| Create a coin, Cashback or Sharing | `create-coin` | Supported | Supported | Supported |
| Create with the creator's first buy | `create-coin` | Supported | Supported | Supported |
| Create with a buy whitelist | `create-coin`, `whitelist` | Supported | Supported | Supported |
| Whitelist: only listed buyers, then opened by the creator | `whitelist`, `curve-buy` | Supported | Supported | Supported |
| Staged launch: the creator signs, the first purchase creates the coin | `sign-launch`, `first-purchase` | Supported | Supported | Supported |
| A second first purchase of the same launch fails | `first-purchase` | Supported | Supported | Supported |
| Curve buy, exact input | `curve-buy` | Supported | Supported | Supported |
| Curve buy, target output | `curve-buy` | Supported | Supported | Supported |
| Curve sell, exact input | `curve-sell` | Supported | Supported | Supported |
| Curve sell, target output | `curve-sell` | Supported | Supported | Supported |
| Graduation | `graduate` | Supported | Supported | Supported |
| Pool buy, exact input | `pool-buy` | Supported | Supported | Supported |
| Pool buy, target output | `pool-buy` | Exact output instead | Supported | Supported |
| Pool buy, exact output | `pool-buy` | Supported | Not supported | Not supported |
| Pool sell, exact input | `pool-sell` | Supported | Supported | Supported |
| Pool sell, target output | `pool-sell` | Exact output instead | Supported | Supported |
| Pool sell, exact output | `pool-sell` | Supported | Not supported | Not supported |
| Coin-to-coin swap through both pools (an approval, then one swap transaction) | `pool-swap` | Not in the examples | Supported | Supported |
| Cashback claim | `claim-cashback` | Supported | Supported | Supported |
| Sharing claim, one coin | `claim-sharing` | Supported | Supported | Supported |
| Sharing claims, several coins in one transaction | `claim-sharing` | Not in the examples | Supported | Supported |
| Sharing admin: set recipients, hand over, freeze | `sharing-admin` | Supported | Supported | Supported |
| Events of a coin | `read-events` | Supported | Supported | Supported |
| Name a revert's error | `decode-error` | In the simulation logs | Supported | Supported |
| Claims while the global stop is set | | See [Testing limits](#testing-limits) | Supported | Supported |
| Seven ABI files against the chain: implementation addresses and function selectors | `verify-abis` | Not applicable | Supported | Supported |

A target output names the least a trade must receive. The script finds an exact input whose
quote reaches the target and makes the target the trade's minimum. The EVM markets and pools,
and the Solana curve, take an exact input only, so that is how they reach a target. An exact
output, where the program delivers exactly the amount you ask for, is what Solana's EscapeSwap
pools run (`swap_base_output`); the EVM pool's hook refuses it.

## What the examples ran against

- **Solana**: a local validator running the released mainnet programs and their configuration,
  with throwaway wallets. The scripts that build a transaction simulated it, then signed and
  sent it. `read-coin`, `read-events`, and `whitelist` and `sharing-admin` without `ACTION`
  only read, and `sign-launch` signed a launch offline.
- **The Solana network check**: with `SOLANA_NETWORK="devnet"` and Solana's public devnet
  endpoint, the check passed and `read-coin` read a devnet coin. With `SOLANA_NETWORK="mainnet"`
  and the public mainnet endpoint, the check passed too. With the other network's endpoint, an
  endpoint that does not answer, or `SOLANA_NETWORK` unset, every script tried stopped before it
  read, simulated, signed or sent anything: the reads, and with `SEND=1` and a keypair a curve
  buy, a pool buy, a Cashback claim and a staged first purchase. `sign-launch` ran with no
  endpoint, as it needs none.
- **Base and Robinhood Chain**: local forks of each mainnet, so the transactions ran on the
  deployed contracts without reaching the real network. The EVM quickstart's read examples
  also ran against mainnet. On the forks, a transaction from the deployed authority's address
  set the global stop: creation and curve trades were then refused with `ContractPaused` and
  pool trades with `TradingPaused`, Cashback and Sharing claims were paid, and trading
  restarted.

The refusals the guides describe were checked to fail: a buy a whitelist does not allow, a
trade past its slippage limit, a second first purchase of a staged coin, and a change to a
frozen Sharing list; on Solana also a change by someone other than a Sharing coin's admin, and
on Base and Robinhood Chain a trade while the global stop is set.

The Solana staged-launch example's signed text, mint, nonce and signature instruction match
the Solana programs' test vectors, for devnet and for mainnet.

## Testing limits

- **No example transaction was sent on a public network.** Run a script that builds a
  transaction without `SEND=1` first: it simulates the transaction and sends nothing. On
  Solana, try a write on devnet before you send it on mainnet.
- **The global stop on Solana.** The examples cannot set it: `pause` needs EscapeHub's
  authority. EscapeHub's tests of the released programs set the stop and claim Cashback while
  it is set. A Sharing claim while the stop is set has not been tested.
- **No Solana example** for a coin-to-coin swap through two pools, or for Sharing claims on
  several coins in one transaction.
- **`verify-abis` checks seven of the ABI files** on each network: those of `TokenFactory`,
  `BondingCurveMarket`, `EscapeSwapRouter`, `EscapeFeeHook`, `FeeSplitter`, `Cashback` and
  `ClaimRouter`. For each, it reads the implementation the chain runs now, checks that the
  manifest names it, and checks that the deployed code contains each function's selector the
  way a dispatcher compares it. That is a pattern match on the bytecode, not a call of each
  function. It does not check `EscapeToken.json` or `UniswapV4Quoter.json`, a function's return
  types, or the events and errors in the files.
