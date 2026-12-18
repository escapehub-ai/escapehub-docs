---
title: "Robinhood Chain"
description: "EscapeHub on Robinhood Chain: the network, its explorer, and the contract addresses."
icon: "/images/chains/robinhood.svg"
---

Robinhood Chain is an Arbitrum Orbit chain. EscapeHub coins on Robinhood Chain trade against ETH. Coins, trading and graduation work the same way on every EVM network: see the [EVM overview](./guide.md) and the [EVM quickstart](./quickstart.md).

## Network

| | |
|---|---|
| Chain id | `4663` |
| Native currency | ETH |
| Explorer | [Blockscout](https://robinhoodchain.blockscout.com) |
| Coin addresses | End in `E5C` |

## Contracts

Copy an address with the button on its block. The first six are EscapeHub's contracts; the last two are the shared contracts every graduated pool uses.

### TokenFactory

Creates every coin together with its bonding-curve market, and holds the global stop.

```text TokenFactory
0x99Feb0E3d5Ba40eB5DF8D914f5A06370CaE5CA6E
```

[View on Blockscout](https://robinhoodchain.blockscout.com/address/0x99Feb0E3d5Ba40eB5DF8D914f5A06370CaE5CA6E) · [Reference](./reference/token-factory.md)

### FeeController

Holds the fee configuration and the fixed curve size that every market reads.

```text FeeController
0x883ed077708fff8E774421A75791F8068aE5CA6E
```

[View on Blockscout](https://robinhoodchain.blockscout.com/address/0x883ed077708fff8E774421A75791F8068aE5CA6E)

### EscapeFeeHook

The Uniswap v4 hook on every graduated pool. It takes each swap's fees.

```text EscapeFeeHook
0x5F49F1E00F805A9038117D702a74EE3E0eA068cC
```

[View on Blockscout](https://robinhoodchain.blockscout.com/address/0x5F49F1E00F805A9038117D702a74EE3E0eA068cC) · [Reference](./reference/escape-fee-hook.md)

### EscapeSwapRouter

EscapeHub's router for graduated pools.

```text EscapeSwapRouter
0x8dA6CE1deb128C45DDEbc8Db91A7845fBaE5CA6E
```

[View on Blockscout](https://robinhoodchain.blockscout.com/address/0x8dA6CE1deb128C45DDEbc8Db91A7845fBaE5CA6E) · [Reference](./reference/escape-swap-router.md)

### Cashback

The Cashback ledger. It records what each trader has earned on Cashback coins, and traders claim their Cashback from it.

```text Cashback
0x5c70f3Ed2992995AF4e1C5b4305a9f803aE5CA6E
```

[View on Blockscout](https://robinhoodchain.blockscout.com/address/0x5c70f3Ed2992995AF4e1C5b4305a9f803aE5CA6E) · [Reference](./reference/cashback.md)

### ClaimRouter

Claims a wallet's Sharing fees from several coins in one transaction.

```text ClaimRouter
0xBC5fC5E8Df51B456e43907606Bb5771d7aE5CA6E
```

[View on Blockscout](https://robinhoodchain.blockscout.com/address/0xBC5fC5E8Df51B456e43907606Bb5771d7aE5CA6E) · [Reference](./reference/claim-router.md)

### PoolManager

Uniswap v4's pool manager, which holds every graduated pool.

```text PoolManager
0x8366a39cc670b4001a1121b8f6a443a643e40951
```

[View on Blockscout](https://robinhoodchain.blockscout.com/address/0x8366a39cc670b4001a1121b8f6a443a643e40951)

### WETH

Wrapped ETH, the ETH side of every graduated pool.

```text WETH
0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73
```

[View on Blockscout](https://robinhoodchain.blockscout.com/address/0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73)
