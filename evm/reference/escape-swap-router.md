---
title: "EscapeSwapRouter reference"
description: "The integrator interface of EscapeSwapRouter: every function, event and error in its published ABI."
---

EscapeHub's router for graduated pools, one per network: buys, sells and coin-to-coin swaps through Uniswap v4.

Its address on each network is on the [Base](../base.md#escapeswaprouter) and [Robinhood Chain](../robinhood.md#escapeswaprouter) pages.

The published ABI is [`EscapeSwapRouter.json`](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/abi/v1/EscapeSwapRouter.json).

Each function is labeled with who can call it:

- **Public:** any wallet can call it.

## Public functions

### `swapExactInput`

**Public:** any wallet can call it.

```solidity
function swapExactInput(
    PoolKey key,
    bool zeroForOne,
    uint256 amountIn,
    uint256 minAmountOut,
    uint256 deadline
) external payable returns (uint256 amountOut);

struct PoolKey {
    address currency0;
    address currency1;
    uint24 fee;
    int24 tickSpacing;
    address hooks;
}
```

Selector `0x5310efdc` (`swapExactInput((address,address,uint24,int24,address),bool,uint256,uint256,uint256)`).

### `swapExactInputTwoHop`

**Public:** any wallet can call it.

```solidity
function swapExactInputTwoHop(
    PoolKey keyA,
    bool zeroForOneA,
    PoolKey keyB,
    bool zeroForOneB,
    uint256 amountIn,
    uint256 minAmountOut,
    uint256 deadline
) external returns (uint256 amountOut);

struct PoolKey {
    address currency0;
    address currency1;
    uint24 fee;
    int24 tickSpacing;
    address hooks;
}
```

Selector `0x8d2fcfdb` (`swapExactInputTwoHop((address,address,uint24,int24,address),bool,(address,address,uint24,int24,address),bool,uint256,uint256,uint256)`).

## Events

An event's topic 0 is the keccak256 hash of its signature; its indexed fields are the topics after it.

### `Swap`

```solidity
event Swap(
    bytes32 indexed poolId,
    address indexed sender,
    uint256 amountIn,
    uint256 amountOut,
    bool zeroForOne
);
```

Topic 0 `0x7ae1fc07b9bee54803f9f0fe130c25b787a7b7cff8159ca04e338454bbd6b61b` (`Swap(bytes32,address,uint256,uint256,bool)`). Indexed: `poolId`, `sender`.

### `TwoHopSwap`

```solidity
event TwoHopSwap(
    bytes32 indexed poolIdA,
    bytes32 indexed poolIdB,
    address indexed sender,
    uint256 amountIn,
    uint256 amountOut
);
```

Topic 0 `0x9dba075aaca63dabe18f4699ee5596a0a42b3431a9b4126ddcb62665fc1318ef` (`TwoHopSwap(bytes32,bytes32,address,uint256,uint256)`). Indexed: `poolIdA`, `poolIdB`, `sender`.

## Errors

A revert carries the error's selector followed by its ABI-encoded arguments.

### `CurrencyMismatch`

```solidity
error CurrencyMismatch();
```

Selector `0xfb42a67d` (`CurrencyMismatch()`).

### `EthTransferFailed`

```solidity
error EthTransferFailed();
```

Selector `0x6d963f88` (`EthTransferFailed()`).

### `Expired`

```solidity
error Expired();
```

Selector `0x203d82d8` (`Expired()`).

### `InsufficientEth`

```solidity
error InsufficientEth();
```

Selector `0xa01a9df6` (`InsufficientEth()`).

### `InsufficientOutput`

```solidity
error InsufficientOutput(uint256 actual, uint256 minimum);
```

Selector `0x2c19b8b8` (`InsufficientOutput(uint256,uint256)`).

### `InvalidPayload`

```solidity
error InvalidPayload();
```

Selector `0x7c6953f9` (`InvalidPayload()`).

### `TokenMismatch`

```solidity
error TokenMismatch();
```

Selector `0x936bb5ad` (`TokenMismatch()`).

### `UnsupportedSelector`

```solidity
error UnsupportedSelector();
```

Selector `0x1e8b8441` (`UnsupportedSelector()`).

### `UnsupportedVersion`

```solidity
error UnsupportedVersion();
```

Selector `0xb01318a5` (`UnsupportedVersion()`).

### `ZeroAmount`

```solidity
error ZeroAmount();
```

Selector `0x1f2a2005` (`ZeroAmount()`).
