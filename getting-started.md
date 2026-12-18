---
title: "Solana quickstart"
sidebarTitle: "Quickstart"
description: "Set up the example project, choose a network, read your first coin, and send a transaction."
---

EscapeHub coins live on Solana and on EVM networks. To work on Solana, set up the examples
below and read a coin. For Base and Robinhood Chain, start with the
[EVM quickstart](./evm/quickstart.md).

<Info>
You need Node.js 22 or later and npm. Reading and simulating need no wallet key: the read
scripts build no transaction, and the scripts that build one simulate it unsigned, so nothing
is sent until you ask for it. `sign-launch.ts` is the one script that needs a key without
sending: it signs a staged launch offline. [What each script does](#what-each-script-does)
lists them.
</Info>

## The examples

The guides are built around a small TypeScript project in
[`solana/examples`](https://github.com/escapehub-ai/escapehub-docs/tree/main/solana/examples)
of this documentation's repository. It uses `@coral-xyz/anchor`, `@solana/web3.js` and
`@solana/spl-token`, and reads the released IDLs in
[`solana/idl`](https://github.com/escapehub-ai/escapehub-docs/tree/main/solana/idl).

<Steps>
<Step title="Get the project">

```bash
git clone https://github.com/escapehub-ai/escapehub-docs
cd escapehub-docs/solana/examples
```

</Step>
<Step title="Install">

```bash
npm install
```

</Step>
<Step title="Choose a network">

Name the network in `SOLANA_NETWORK`, `devnet` or `mainnet`. The scripts never guess it and
refuse to run without it. Every script but `sign-launch.ts` first asks the RPC endpoint for
its genesis hash, which identifies a cluster, and stops with nothing signed or sent if the
endpoint does not answer or serves another network. The program ids are the same on both
networks; each network's genesis hash and address lookup table are on
[Programs and addresses](./solana/programs.md#networks).

<Tabs>
<Tab title="Devnet">

```bash
export SOLANA_NETWORK="devnet"
export RPC_URL="https://api.devnet.solana.com"
```

This is Solana's public devnet endpoint; any devnet endpoint works. Devnet coins and pools
behave like mainnet's, and devnet SOL is free from the devnet faucet.

</Tab>
<Tab title="Mainnet">

```bash
export SOLANA_NETWORK="mainnet"
export RPC_URL="https://your-mainnet-rpc.example.com"
```

Replace the `RPC_URL` value with your mainnet RPC endpoint. Without `RPC_URL` the scripts use
Solana's public mainnet endpoint, which is rate-limited.

</Tab>
</Tabs>

`SOLANA_NETWORK` is also the network a [staged launch](./solana/create-coin.md#staged-launch)
is signed for: its signature is valid on that network only.

</Step>
<Step title="Read a coin">

```bash
MINT="YourCoinMint…hub" npx tsx read-coin.ts
```

Replace `YourCoinMint…hub` with a coin's mint address. The script prints the coin's curve, its
fee rates and its price, or its pool once it has graduated.

</Step>
</Steps>

## What the examples cover

| Task | Scripts | Guide |
|---|---|---|
| Create a coin, with a first buy or a whitelist | `create-coin.ts`, `whitelist.ts` | [Create a coin](./solana/create-coin.md) |
| Launch a coin its first buyer creates | `sign-launch.ts`, `first-purchase.ts` | [Create a coin](./solana/create-coin.md#staged-launch) |
| Trade on the bonding curve, and graduate a coin | `curve-buy.ts`, `curve-sell.ts`, `graduate.ts` | [Trading on the bonding curve](./solana/bonding-curve.md) |
| Trade in the EscapeSwap pool, once graduated | `pool-buy.ts`, `pool-sell.ts` | [Trading in EscapeSwap pools](./solana/escapeswap-pools.md) |
| Claim creator fees, and manage a Sharing coin | `claim-cashback.ts`, `claim-sharing.ts`, `sharing-admin.ts` | [Creator fees](./solana/creator-fees.md) |
| Read a coin's events | `read-events.ts` | [Events and errors](./solana/events-and-errors.md) |

A script that acts for a wallet takes that wallet's address in `TRADER`, for example
`TRADER="YourWalletAddress"`.

[Supported flows](./coverage.md) lists what each network supports and the limits of the testing.

## What each script does

| Scripts | What they do |
|---|---|
| `read-coin.ts`, `read-events.ts`, and `whitelist.ts` and `sharing-admin.ts` without `ACTION` | Read only: they build no transaction and need no key. |
| `sign-launch.ts` | Signs offline: the creator's signature over a staged launch, written to a file. It needs `KEYPAIR` and `SOLANA_NETWORK`, reads nothing from the chain, needs no RPC endpoint, and sends nothing. |
| `create-coin.ts`, `first-purchase.ts`, `curve-buy.ts`, `curve-sell.ts`, `graduate.ts`, `pool-buy.ts`, `pool-sell.ts`, `claim-cashback.ts`, `claim-sharing.ts`, and `whitelist.ts` and `sharing-admin.ts` with an `ACTION` | Build a transaction and simulate it unsigned, for the wallet in `TRADER`. With `SEND=1` and `KEYPAIR` they sign and send it, and only after the simulation succeeds. |

Every script but `sign-launch.ts` checks the RPC endpoint's genesis hash before anything else.

## Send a transaction

A script that builds a transaction simulates it by default. To sign and send, add `SEND=1` and
`KEYPAIR`, the path of a Solana CLI keypair file. That key signs and pays for the transaction,
and takes the place of `TRADER`:

```bash
SEND="1" KEYPAIR="$HOME/.config/solana/id.json" MINT="YourCoinMint…hub" LAMPORTS="10000000" npx tsx curve-buy.ts
```

Replace the keypair path with your own keypair file and `YourCoinMint…hub` with the coin's
mint. The script checks the network first, then simulates, and signs and sends only when the
simulation succeeds. With `SOLANA_NETWORK` unset, or an RPC endpoint that does not answer or
serves another network, it stops before it signs anything.

<Warning>
Try a write on devnet before you send it on mainnet. On mainnet, a sent transaction spends
real SOL.
</Warning>

## Finding a coin

Every EscapeHub coin is a Token-2022 mint whose address ends in `hub`. A coin's page on
[escapehub.ai](https://escapehub.ai) shows its mint address. On chain, every coin has a
`BondingCurve` account at `["bonding-curve", mint]` under Escape Curve; reading the program's
`BondingCurve` accounts lists every coin.
