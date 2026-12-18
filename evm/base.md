---
title: "Base"
description: "EscapeHub on Base: the network, its explorer, and the contract addresses."
icon: "/images/chains/base.svg"
---

Base is an Ethereum layer 2. EscapeHub coins on Base trade against ETH. Coins, trading and graduation work the same way on every EVM network: see the [EVM overview](./guide.md) and the [EVM quickstart](./quickstart.md).

## Network

| | |
|---|---|
| Chain id | `8453` |
| Native currency | ETH |
| Explorer | [Basescan](https://basescan.org) |
| Coin addresses | End in `E5C` |

## Contracts

Copy an address with the button on its block. The first six are EscapeHub's contracts; the last two are the shared contracts every graduated pool uses.

### TokenFactory

Creates every coin together with its bonding-curve market, and holds the global stop.

```text TokenFactory
0x99Feb0E3d5Ba40eB5DF8D914f5A06370CaE5CA6E
```

[View on Basescan](https://basescan.org/address/0x99Feb0E3d5Ba40eB5DF8D914f5A06370CaE5CA6E) · [Reference](./reference/token-factory.md)

### FeeController

Holds the fee configuration and the fixed curve size that every market reads.

```text FeeController
0x883ed077708fff8E774421A75791F8068aE5CA6E
```

[View on Basescan](https://basescan.org/address/0x883ed077708fff8E774421A75791F8068aE5CA6E)

### EscapeFeeHook

The Uniswap v4 hook on every graduated pool. It takes each swap's fees.

```text EscapeFeeHook
0x02B9F879b64958EAe4B4703668376F9eF42528CC
```

[View on Basescan](https://basescan.org/address/0x02B9F879b64958EAe4B4703668376F9eF42528CC) · [Reference](./reference/escape-fee-hook.md)

### EscapeSwapRouter

EscapeHub's router for graduated pools.

```text EscapeSwapRouter
0x8dA6CE1deb128C45DDEbc8Db91A7845fBaE5CA6E
```

[View on Basescan](https://basescan.org/address/0x8dA6CE1deb128C45DDEbc8Db91A7845fBaE5CA6E) · [Reference](./reference/escape-swap-router.md)

### Cashback

The Cashback ledger. It records what each trader has earned on Cashback coins, and traders claim their Cashback from it.

```text Cashback
0x5c70f3Ed2992995AF4e1C5b4305a9f803aE5CA6E
```

[View on Basescan](https://basescan.org/address/0x5c70f3Ed2992995AF4e1C5b4305a9f803aE5CA6E) · [Reference](./reference/cashback.md)

### ClaimRouter

Claims a wallet's Sharing fees from several coins in one transaction.

```text ClaimRouter
0xBC5fC5E8Df51B456e43907606Bb5771d7aE5CA6E
```

[View on Basescan](https://basescan.org/address/0xBC5fC5E8Df51B456e43907606Bb5771d7aE5CA6E) · [Reference](./reference/claim-router.md)

### PoolManager

Uniswap v4's pool manager, which holds every graduated pool.

```text PoolManager
0x498581ff718922c3f8e6a244956af099b2652b2b
```

[View on Basescan](https://basescan.org/address/0x498581ff718922c3f8e6a244956af099b2652b2b)

### WETH

Wrapped ETH, the ETH side of every graduated pool.

```text WETH
0x4200000000000000000000000000000000000006
```

[View on Basescan](https://basescan.org/address/0x4200000000000000000000000000000000000006)
