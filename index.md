---
title: "EscapeHub developer documentation"
sidebarTitle: "Home"
description: "Create, read, quote and trade EscapeHub coins on Solana, Base and Robinhood Chain from your own code."
---

EscapeHub is a launchpad for coins. Every coin launches on a bonding curve, and the buy that
takes the curve's last coins graduates it into its own liquidity pool in the same
transaction. Everything runs on chain, so you can create coins, trade them, collect creator
fees and follow their activity from your own code, without going through the EscapeHub app.

## Choose a network

<Columns cols={3}>
  <Card title="Solana" icon="/images/chains/solana.svg" href="/getting-started">
    Programs, released IDLs and runnable TypeScript for every flow. Start with the quickstart.
  </Card>
  <Card title="Base" icon="/images/chains/base.svg" href="/evm/base">
    The network, its explorer and the contract addresses.
  </Card>
  <Card title="Robinhood Chain" icon="/images/chains/robinhood.svg" href="/evm/robinhood">
    The network, its explorer and the contract addresses.
  </Card>
</Columns>

## What you can build

Every flow below has a runnable TypeScript example. The read scripts build no transaction and
need no key. A staged launch's `sign-launch.ts` signs the launch with the creator's key and
sends nothing. The scripts that build a transaction simulate it by default. They send it only
when you set `SEND=1` and give a key, and only after the simulation succeeds.
[Supported flows](./coverage.md) lists what each network supports and the limits of the testing.

| Flow | Solana | Base and Robinhood Chain |
| --- | --- | --- |
| Read a coin, its curve and its pool | [Bonding curve](./solana/bonding-curve.md) | [Curve trading](./evm/trading.md#read-a-coin); a coin's supply and a balance in the [Quickstart](./evm/quickstart.md) (also in Go) |
| Create a coin, with a first buy and a whitelist | [Create a coin](./solana/create-coin.md) | [Create a coin](./evm/create-coin.md) |
| Staged launch: the creator signs, the first buyer creates | [Create a coin](./solana/create-coin.md) | [Create a coin](./evm/create-coin.md) |
| Quote, buy and sell on the curve, exact input or target output | [Bonding curve](./solana/bonding-curve.md) | [Curve trading](./evm/trading.md) |
| Graduation | [Bonding curve](./solana/bonding-curve.md) | [Curve trading](./evm/trading.md) |
| Pool swaps: exact input; exact output on Solana, target output on EVM | [EscapeSwap pools](./solana/escapeswap-pools.md) | [Pools](./evm/pools.md) |
| Cashback and Sharing claims, Sharing admin | [Creator fees](./solana/creator-fees.md) | [Fees and claims](./evm/fees.md) |
| Events and errors | [Events and errors](./solana/events-and-errors.md) | [Events and errors](./evm/events-and-errors.md) |

## How a coin works

<Steps>
<Step title="Launch">
A coin is created with its own bonding curve and a fixed supply. Nobody can mint more or
change its name or metadata. Its creator chooses for good where the creator fee goes:
Cashback to each trader, or Sharing between recipients the creator picks.
</Step>
<Step title="Trade on the curve">
Buyers and sellers trade against the curve. Its price rises as coins are bought.
</Step>
<Step title="Graduate">
The buy that takes the curve's last coins opens the coin's pool in the same transaction, an
EscapeSwap pool on Solana and a Uniswap v4 pool on Base and Robinhood Chain, and seeds it with
what the curve collected. That liquidity is locked for good, and trading continues in the
pool.
</Step>
</Steps>

The details differ by network: see the [Solana coin lifecycle](./solana/coin-lifecycle.md) and
the [EVM overview](./evm/guide.md).

## Start building

<Columns cols={2}>
  <Card title="Solana quickstart" icon="rocket" href="/getting-started">
    Set up the examples and read your first coin.
  </Card>
  <Card title="EVM quickstart" icon="rocket" href="/evm/quickstart">
    Check the chain, read a coin and its transfers, in TypeScript or Go.
  </Card>
  <Card title="Addresses" icon="location-dot" href="/solana/programs">
    Solana program ids and accounts; the Base and Robinhood Chain pages list every contract.
  </Card>
  <Card title="Interface reference" icon="book" href="/evm/reference/token-factory">
    Every Solana instruction, and the EVM functions, events and errors an integration uses.
  </Card>
</Columns>

The source of the Solana programs is public at
[escapehub-ai/escapehub-solana-programs](https://github.com/escapehub-ai/escapehub-solana-programs),
with the commands to rebuild the deployed binaries and compare them with the programs on
chain. For Base and Robinhood Chain, the [ABI files](./evm/abi.md) of EscapeHub's contracts
come from a build whose code matches the deployed contracts byte for byte, and a script checks
seven of them against the chain.

## Get help

Questions about an integration, or something in these docs that does not work as described?
Email [support@escapehub.ai](mailto:support@escapehub.ai).

If your question is about a transaction, include the network and transaction ID so we can find it.
