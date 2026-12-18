---
title: "EVM overview"
sidebarTitle: "Overview"
description: "How EscapeHub coins are created, trade on their bonding curve and graduate into a Uniswap v4 pool on Base and Robinhood Chain."
---

EscapeHub runs the same contracts on two EVM networks, both mainnet: Base (chain id 8453) and
Robinhood Chain (chain id 4663). Coins on both trade against ETH. Each network's page lists its
contract addresses and explorer links.

<Columns cols={2}>
  <Card title="Base" icon="/images/chains/base.svg" href="/evm/base">
    Network, explorer and contract addresses.
  </Card>
  <Card title="Robinhood Chain" icon="/images/chains/robinhood.svg" href="/evm/robinhood">
    Network, explorer and contract addresses.
  </Card>
</Columns>

## Coins

Every coin is an ERC-20 token that also implements ERC-1363 `transferAndCall`, which is how it
is sold in one transaction. A coin has 18 decimals and a fixed supply of 1,000,000,000, and its
address ends in `E5C`, written in upper case in the checksummed address. The coin contract is
fixed code: nobody can mint more of a coin or change its name or symbol.

## Coin lifecycle

<Steps>
<Step title="Creation">

The `TokenFactory` creates the coin and its own bonding-curve market in one transaction. A coin
is created in one of two ways:

- **By its creator,** who can add a buy whitelist and make the first purchase in the same
  transaction.
- **As a public launch:** the creator signs the launch off chain, and whoever makes the coin's
  first purchase creates the coin in the same transaction as that purchase.

The creator also chooses where the coin's creator fee goes, Cashback or Sharing, and the
choice is fixed for good. See [Create a coin](./create-coin.md).

</Step>
<Step title="Bonding curve">

The coin trades against its market for ETH, and its price rises as coins are bought.

- A **buy** sends ETH to the market and receives the coin.
- A **sell** sends the coin to the market with `transferAndCall` and receives ETH, in one
  transaction with no approval step.

Every trade states the least it accepts and a deadline, and fails rather than fill below that
minimum or after the deadline. Each trade pays a protocol fee and a creator fee. See
[Trade on the bonding curve](./trading.md).

</Step>
<Step title="Graduation">

The buy that takes the curve's last coins completes the curve and graduates the coin in the
same transaction:

1. It creates the coin's Uniswap v4 pool, which pairs the coin with wrapped ETH and runs
   EscapeHub's fee hook.
2. It seeds the pool with the ETH the curve collected and the coins held back for it.
3. It sends the pool's liquidity position to `0x000000000000000000000000000000000000dEaD`, so
   the liquidity is locked for good.

There is no separate migration step and no graduation fee.

</Step>
<Step title="Pool trading">

From then on the coin trades in its pool. EscapeHub's `EscapeSwapRouter` buys with ETH and
sells with `transferAndCall`. Every swap in the pool passes through EscapeHub's fee hook,
whichever router sends it. The hook sets each swap's fees from a tier table keyed to the
coin's market cap. See [Trade in the pool](./pools.md).

</Step>
</Steps>

<Note>
The current fee rates are on [escapehub.ai/fees](https://escapehub.ai/fees).
</Note>

## Whitelists

A creator can create a coin with a buy whitelist of up to 80 addresses. While the whitelist is
on, only those addresses and the creator can buy on the curve. The creator can open the coin
to everyone, and opening is one-way. See [Whitelists](./create-coin.md#whitelists).

## Creator fees

Every trade's creator fee, on the curve and in the pool, goes one of two ways, chosen when the
coin is created:

<Tabs>
<Tab title="Cashback">

The fee is credited to the trader who paid it, in the network's `Cashback` contract. The trader
claims it from there. Anyone can submit a trader's claim; the ETH always goes to the trader.

</Tab>
<Tab title="Sharing">

The fee goes to the coin's own fee splitter, which divides it between up to ten recipients by
their shares. The coin's creator owns the splitter at first: the owner can change the
recipients, hand ownership to another wallet, or freeze the recipients for good. Each
recipient claims their own balance, frozen or not. `ClaimRouter` claims a wallet's balances
from several coins in one transaction.

</Tab>
</Tabs>

See [Creator fees and claims](./fees.md).

## The global stop

The `TokenFactory` holds one stop. While it is set:

- no coin can be created (`ContractPaused`);
- every curve buy and sell is refused (`ContractPaused`), so no coin can graduate;
- every swap through EscapeHub's fee hook is refused, quotes included (`TradingPaused`).

Claims keep working while it is set: Cashback, the fee splitters and `ClaimRouter` do not read
the stop. [Supported flows](../coverage.md) lists what was tested with the stop set.

## Upgradeability

`TokenFactory`, `FeeController`, `EscapeFeeHook`, `EscapeSwapRouter` and `Cashback` are
ERC-1967 proxies. Each coin's market and each Sharing coin's fee splitter is a beacon proxy:
all markets share one beacon and all fee splitters another. `ClaimRouter` and every coin
contract are fixed code. An EscapeHub upgrade can therefore change how the proxied contracts
behave; a coin's own contract cannot be upgraded.

The [manifest](./abi.md#the-manifest) of the published ABIs records the implementation
addresses they match, and `verify-abis.ts` checks them against the chain.

## Finding things on an explorer

| Network | Explorer |
|---|---|
| Base | [Basescan](https://basescan.org) |
| Robinhood Chain | [Blockscout](https://robinhoodchain.blockscout.com) |

- A coin's explorer page shows its transfers and holders like any ERC-20 token.
- A coin's creation transaction is sent to the network's `TokenFactory`, and also creates the
  coin's market. The factory's `tokenToMarket(coin)` returns the market.
- A coin's page on [escapehub.ai](https://escapehub.ai) shows its address.

## Pages

<Columns cols={2}>
  <Card title="Quickstart" icon="rocket" href="/evm/quickstart">
    Set up the examples and read your first coin.
  </Card>
  <Card title="Create a coin" icon="plus" href="/evm/create-coin">
    Creator-signed coins, whitelists and public launches.
  </Card>
  <Card title="Trade on the bonding curve" icon="chart-line" href="/evm/trading">
    Quote, buy, sell and graduate a coin.
  </Card>
  <Card title="Trade in the pool" icon="arrow-right-arrow-left" href="/evm/pools">
    Swap a graduated coin in its Uniswap v4 pool.
  </Card>
  <Card title="Creator fees and claims" icon="coins" href="/evm/fees">
    Cashback, Sharing and how each is claimed.
  </Card>
  <Card title="Events and errors" icon="bolt" href="/evm/events-and-errors">
    What each contract emits, and what its errors mean.
  </Card>
  <Card title="ABIs" icon="file-code" href="/evm/abi">
    The versioned ABI files and how to check them against the chain.
  </Card>
  <Card title="Interface reference" icon="book" href="/evm/reference/token-factory">
    The functions, events and errors an integration uses, contract by contract.
  </Card>
</Columns>
