# EscapeHub developer documentation

EscapeHub is a launchpad for coins. Every coin launches on a bonding curve, and the buy that
takes the curve's last coins graduates it into its own liquidity pool in the same
transaction. Everything runs on chain, on Solana, Base and Robinhood Chain: you can create
coins, quote and trade them, collect creator fees and follow their activity from your own
code.

The documentation is published at [docs.escapehub.ai](https://docs.escapehub.ai). This
repository holds its source and every example it shows.

## Contents

- [Supported flows](./coverage.md): what each network supports, the example for each flow,
  and the limits of the testing
- Solana
  - [Quickstart](./getting-started.md): the examples and your first read of a coin
  - [Programs and addresses](./solana/programs.md): program ids, networks and derived addresses
  - [Coin lifecycle](./solana/coin-lifecycle.md): creation, the bonding curve, graduation
  - [Create a coin](./solana/create-coin.md): first buy, whitelists, staged launches
  - [Trading on the bonding curve](./solana/bonding-curve.md)
  - [Trading in EscapeSwap pools](./solana/escapeswap-pools.md)
  - [Creator fees](./solana/creator-fees.md): Cashback, Sharing and the Sharing admin
  - [Events and errors](./solana/events-and-errors.md)
  - Interface reference: [Escape Curve](./solana/reference/escape-curve.md),
    [Escape Fee](./solana/reference/escape-fee.md), [EscapeSwap](./solana/reference/escapeswap.md)
  - [IDL files](./solana/idl/) of the deployed programs and [examples](./solana/examples/)
- Base and Robinhood Chain
  - [EVM overview](./evm/guide.md) and [quickstart](./evm/quickstart.md) (TypeScript and Go)
  - [Base](./evm/base.md) and [Robinhood Chain](./evm/robinhood.md): networks, explorers and
    contract addresses
  - [Create a coin](./evm/create-coin.md), [curve trading](./evm/trading.md),
    [pools](./evm/pools.md), [fees and claims](./evm/fees.md),
    [events and errors](./evm/events-and-errors.md)
  - [ABI files](./evm/abi.md) ([abi/v1](./evm/abi/v1/)), the
    [interface reference](./evm/reference/token-factory.md) and [examples](./evm/examples/)

## Running the examples

Each examples folder is its own project with a lockfile: run `npm install` in it, then run a
script with `npx tsx <script>.ts`. Depending on the script and how you run it, it does one of
four things:

- **Reads**: it builds no transaction and needs no key.
- **Signs off chain**: `sign-launch.ts` signs a staged launch with the creator's key and sends
  nothing.
- **Simulates**: a script that builds a transaction simulates it by default and sends nothing.
- **Sends**: with `SEND=1` and a key, the same script signs and sends the transaction, and only
  after the simulation succeeds.

Every script needs its network named; none is assumed. The Solana scripts take
`SOLANA_NETWORK=devnet` or `mainnet`, and every one that talks to the chain stops unless its RPC
endpoint's genesis hash is that network's. The EVM scripts take `NETWORK=base` or `robinhood`,
stop before they call any endpoint without it, and check the endpoint's chain id before they
read, simulate or send. The EVM folder also holds a Go version of the token read:
`NETWORK="base" TOKEN="0x…" WALLET="0x…" go run read-token.go`.

## Program source

The source of the Solana programs, with the commands to rebuild the deployed binaries, is at
[escapehub-ai/escapehub-solana-programs](https://github.com/escapehub-ai/escapehub-solana-programs).
To report a security issue, follow its
[security policy](https://github.com/escapehub-ai/escapehub-solana-programs/blob/main/SECURITY.md).
