---
title: "Coin lifecycle"
description: "How an EscapeHub coin is created, trades on its bonding curve, and graduates into its EscapeSwap pool."
---

A coin goes through three stages: it is created with its bonding curve, it trades on that
curve, and the buy that takes the curve's last tokens graduates it into an EscapeSwap pool.

## Creation

A coin is a Token-2022 mint whose address ends in `hub`. Escape Curve creates the mint, its
metadata and its `BondingCurve` account in one instruction, and gives up the mint authority
and the metadata authorities in the same instruction: nobody can mint more of the coin or
change its name, symbol or metadata afterwards.

Two instructions create a coin:

- `create`, signed by the coin's creator. A creator can add a buy whitelist here.
- `create_staged_and_buy`, for a launch the creator signed off chain: whoever makes the coin's
  first purchase creates the coin in the same instruction as that purchase. The creator's
  signature is checked by an Ed25519 signature-verification instruction placed last in the
  transaction. Of two buyers racing to make the first purchase, exactly one creates the coin;
  the other's transaction fails and changes nothing.

Every coin's curve starts from the launch parameters stored in Escape Curve's `GlobalConfig`,
and its creation emits `TokenCreated` with the coin's starting reserves and fee rates.

[Create a coin](./create-coin.md) builds both instructions, with the creator's first buy, a
whitelist and a staged launch, in runnable examples.

## The bonding curve

The coin trades against its curve with Escape Curve's `buy` and `sell`. The curve is a
constant product over virtual reserves: its price rises as tokens are bought. Each trade pays
a protocol fee and a creator fee at the rates stored in the coin's `BondingCurve` when it was
created; those rates never change.

[Trading on the bonding curve](./bonding-curve.md) has the math, the accounts and runnable
examples.

### Whitelists

A coin created with a whitelist starts gated: only the addresses on its whitelist, and the
coin's creator, can buy on the curve. The creator can open the coin to everyone; opening is
one-way, and it closes the whitelist account and returns its rent to the creator. The coin's
`whitelistMode` tells the state: `0` open, `1` gated, `2` opened after a whitelist. See
[Whitelists](./create-coin.md#whitelists) for the instructions and an example.

### Creator fees

Every coin routes its creator fee one of two ways, chosen at creation and fixed for good:

- **Cashback:** the fee goes to the trader who paid it, to be claimed later.
- **Sharing:** the fee goes to the coin's fee vault, split between up to ten recipients.

The routing applies on the curve and in the pool alike. See [Creator fees](./creator-fees.md).

## Graduation

The buy that takes the curve's last tokens graduates the coin in the same instruction:

1. It creates the coin's EscapeSwap pool.
2. It seeds the pool with the tokens the curve held back for it and with the SOL the curve
   collected.
3. It mints the pool's initial liquidity tokens and burns them, so the pool's liquidity can
   never be withdrawn.

That buy takes only the tokens that were left and is charged only the SOL they cost, with its
fees; the rest of the SOL it offered is never debited. The graduation emits
`GraduationEvent`, naming the pool and its opening reserves. There is no separate migration
step and no waiting period. [Graduate a coin](./bonding-curve.md#graduate-a-coin) builds such a
buy.

From then on the coin trades in its pool with EscapeSwap's `swap_base_input` and
`swap_base_output`, and the curve refuses trades with `AlreadyGraduated`. See
[Trading in EscapeSwap pools](./escapeswap-pools.md).

## The global stop

Escape Curve's `GlobalConfig` holds one `paused` flag. While it is set, the programs refuse
every trade, on curves and in pools, and every creation (`Paused` on the curve, `GloballyPaused`
in a pool). Claims keep working while it is set: `claim_cashback` and `claim_sharing` take no
account that holds the stop, so earned Cashback and Sharing fees can still be collected.

## Upgrades

The three programs are upgradeable: each has an upgrade authority, which you can read from the
program's data account (for example with `solana program show`). An upgrade can change how the
programs behave. The published [IDLs](https://github.com/escapehub-ai/escapehub-docs/tree/main/solana/idl)
describe the programs as released, and the
[program source repository](https://github.com/escapehub-ai/escapehub-solana-programs) has the
commands to rebuild the deployed binaries and compare them with the programs on chain.
