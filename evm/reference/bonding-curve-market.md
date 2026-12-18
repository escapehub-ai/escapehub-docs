---
title: "BondingCurveMarket reference"
description: "The integrator interface of BondingCurveMarket: every function, event and error in its published ABI."
---

One market per coin: the bonding curve the coin trades on until it graduates. At graduation, the market seeds the coin's Uniswap v4 pool.

The published ABI is [`BondingCurveMarket.json`](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/abi/v1/BondingCurveMarket.json).

Each function is labeled with who can call it:

- **Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.
- **Public:** any wallet can call it.
- **Coin creator:** only the coin's creator can call it. A create call makes its caller the creator.

## Read functions

### `bondingFeeBps`

**Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

```solidity
function bondingFeeBps() external pure returns (uint256 protocolFeeBps, uint256 creatorFeeBps);
```

Selector `0xeba3c038` (`bondingFeeBps()`).

### `getBuyQuote`

**Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

```solidity
function getBuyQuote(
    uint256 ethIn
) external view returns (uint256 tokensOut, uint256 protocolFee, uint256 creatorFee);
```

Selector `0xb390452c` (`getBuyQuote(uint256)`).

### `getCurveState`

**Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

```solidity
function getCurveState() external view returns (CurveState);

struct CurveState {
    uint256 virtualNativeOffset;
    uint256 virtualTokenOffset;
    uint256 initialSellable;
    uint256 reservedForLP;
    uint256 realEthCollected;
    uint256 remainingSellable;
    bool bonded;
    address token;
    address creator;
    address feeDestination;
    uint8 feeRouting;
    bytes32 lpPoolId;
}
```

Selector `0xc417d1f0` (`getCurveState()`).

### `getSellQuote`

**Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

```solidity
function getSellQuote(
    uint256 tokensIn
) external view returns (uint256 ethOut, uint256 protocolFee, uint256 creatorFee);
```

Selector `0x0812530e` (`getSellQuote(uint256)`).

### `getWhitelist`

**Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

```solidity
function getWhitelist() external view returns (address[]);
```

Selector `0xd01f63f5` (`getWhitelist()`).

### `whitelisted`

**Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

```solidity
function whitelisted(address) external view returns (bool);
```

Selector `0xd936547e` (`whitelisted(address)`).

### `whitelistMode`

**Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

```solidity
function whitelistMode() external view returns (uint8);
```

Selector `0x70c757ec` (`whitelistMode()`).

## Public functions

### `buy`

**Public:** any wallet can call it.

```solidity
function buy(uint256 minTokensOut, uint256 deadline) external payable returns (uint256 tokensOut);
```

Selector `0xd6febde8` (`buy(uint256,uint256)`).

## Coin creator functions

### `openTrading`

**Coin creator:** only the coin's creator can call it. A create call makes its caller the creator.

```solidity
function openTrading() external;
```

Selector `0xc9567bf9` (`openTrading()`).

## Events

An event's topic 0 is the keccak256 hash of its signature; its indexed fields are the topics after it.

### `Bonded`

```solidity
event Bonded(
    address indexed token,
    uint256 totalEthCollected,
    uint256 finalPrice,
    uint256 priceMultiple,
    uint256 timestamp
);
```

Topic 0 `0x2fa887dbaa2b6b55971fc4d2686b753756c04fd71bbd0534954807d55a1f5ada` (`Bonded(address,uint256,uint256,uint256,uint256)`). Indexed: `token`.

### `Buy` event

```solidity
event Buy(
    address indexed token,
    address indexed buyer,
    uint256 ethInGross,
    uint256 ethInNet,
    uint256 protocolFee,
    uint256 creatorFee,
    uint256 tokensOut,
    uint256 newPrice,
    uint256 newRealEth,
    uint256 newRemaining,
    uint256 timestamp
);
```

Topic 0 `0xde5ffe4e1575da76b6f7188a1cf7d352baad4f17a4f99b6bbda2fe85121ed5f7` (`Buy(address,address,uint256,uint256,uint256,uint256,uint256,uint256,uint256,uint256,uint256)`). Indexed: `token`, `buyer`.

### `Migrated`

```solidity
event Migrated(
    address indexed token,
    bytes32 indexed poolId,
    uint256 tokensSeeded,
    uint256 ethSeeded,
    uint128 liquidityMinted,
    uint256 positionTokenId,
    uint160 sqrtPriceX96,
    uint256 finalCurvePrice,
    uint256 timestamp
);
```

Topic 0 `0x8e289bb6b9289160fb55618a7666c9272db1c712796638d6dab52c7184b701a9` (`Migrated(address,bytes32,uint256,uint256,uint128,uint256,uint160,uint256,uint256)`). Indexed: `token`, `poolId`.

### `Sell`

```solidity
event Sell(
    address indexed token,
    address indexed seller,
    uint256 tokensIn,
    uint256 ethOutGross,
    uint256 ethOutNet,
    uint256 protocolFee,
    uint256 creatorFee,
    uint256 newPrice,
    uint256 newRealEth,
    uint256 newRemaining,
    uint256 timestamp
);
```

Topic 0 `0x5e4478dacb7ca21fc2603eadbcbfb192f577ba3b6ad8f709533aa3b9badd7a79` (`Sell(address,address,uint256,uint256,uint256,uint256,uint256,uint256,uint256,uint256,uint256)`). Indexed: `token`, `seller`.

### `WhitelistOpened`

```solidity
event WhitelistOpened(address indexed token, address indexed creator, uint256 timestamp);
```

Topic 0 `0xf43b1073537d37728ef5a14d7dc0c77667e44f32f0a70da971f0294ccffba276` (`WhitelistOpened(address,address,uint256)`). Indexed: `token`, `creator`.

## Errors

A revert carries the error's selector followed by its ABI-encoded arguments.

### `ContractPaused`

```solidity
error ContractPaused();
```

Selector `0xab35696f` (`ContractPaused()`).

### `CurveBonded`

```solidity
error CurveBonded();
```

Selector `0x387cbea4` (`CurveBonded()`).

### `DustTrade`

```solidity
error DustTrade();
```

Selector `0x3c468c50` (`DustTrade()`).

### `ETHTransferFailed`

```solidity
error ETHTransferFailed();
```

Selector `0xb12d13eb` (`ETHTransferFailed()`).

### `Expired`

```solidity
error Expired();
```

Selector `0x203d82d8` (`Expired()`).

### `InsufficientGasForMigration`

```solidity
error InsufficientGasForMigration(uint256 available, uint256 required);
```

Selector `0x2186864a` (`InsufficientGasForMigration(uint256,uint256)`).

### `NotCreator`

```solidity
error NotCreator();
```

Selector `0x93687c0b` (`NotCreator()`).

### `NotWhitelisted`

```solidity
error NotWhitelisted();
```

Selector `0x584a7938` (`NotWhitelisted()`).

### `Slippage`

```solidity
error Slippage(uint256 received, uint256 minimum);
```

Selector `0x2746152a` (`Slippage(uint256,uint256)`).

### `UnauthorizedToken`

```solidity
error UnauthorizedToken();
```

Selector `0x7e5f9349` (`UnauthorizedToken()`).

### `WhitelistNotGated`

```solidity
error WhitelistNotGated();
```

Selector `0x86145104` (`WhitelistNotGated()`).

### `ZeroInput`

```solidity
error ZeroInput();
```

Selector `0xaf458c07` (`ZeroInput()`).
