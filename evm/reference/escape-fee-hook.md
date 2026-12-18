---
title: "EscapeFeeHook reference"
description: "The integrator interface of EscapeFeeHook: every function, event and error in its published ABI."
---

The Uniswap v4 hook on every graduated pool, one per network. It takes each swap's fees and refuses exact-output swaps.

Its address on each network is on the [Base](../base.md#escapefeehook) and [Robinhood Chain](../robinhood.md#escapefeehook) pages.

The published ABI is [`EscapeFeeHook.json`](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/abi/v1/EscapeFeeHook.json).

Each function is labeled with who can call it:

- **Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

## Read functions

### `getCurrentFeeConfig`

**Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

```solidity
function getCurrentFeeConfig(
    PoolKey key
) external view returns (
    uint256 protocolFeeCbps,
    uint256 creatorFeeCbps,
    uint256 lpFeeCbps,
    address feeDestination,
    uint8 feeRouting
);

struct PoolKey {
    address currency0;
    address currency1;
    uint24 fee;
    int24 tickSpacing;
    address hooks;
}
```

Selector `0xb1dc94f1` (`getCurrentFeeConfig((address,address,uint24,int24,address))`).

## Events

An event's topic 0 is the keccak256 hash of its signature; its indexed fields are the topics after it.

### `SwapWithFee`

```solidity
event SwapWithFee(
    bytes32 indexed poolId,
    address indexed token,
    address indexed sender,
    uint256 inputAmount,
    uint256 feeAmount,
    uint256 protocolFee,
    uint256 creatorFee
);
```

Topic 0 `0x8998e0f894431c2714eec436c28af9db0fe0218afd490183d68b65f9e3f84a97` (`SwapWithFee(bytes32,address,address,uint256,uint256,uint256,uint256)`). Indexed: `poolId`, `token`, `sender`.

## Errors

A revert carries the error's selector followed by its ABI-encoded arguments.

### `ExactOutputNotSupported`

```solidity
error ExactOutputNotSupported();
```

Selector `0x21b865b3` (`ExactOutputNotSupported()`).

### `PoolNotInitialized`

```solidity
error PoolNotInitialized();
```

Selector `0x486aa307` (`PoolNotInitialized()`).

### `TradingPaused`

```solidity
error TradingPaused();
```

Selector `0x02b874a6` (`TradingPaused()`).
