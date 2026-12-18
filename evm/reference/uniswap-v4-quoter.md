---
title: "UniswapV4Quoter reference"
description: "The integrator interface of UniswapV4Quoter: every function, event and error in its published ABI."
---

Uniswap v4's Quoter, deployed by Uniswap. This page lists only the one function the examples call, from Uniswap's own interface.

The published ABI is [`UniswapV4Quoter.json`](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/abi/v1/UniswapV4Quoter.json).

Each function is labeled with who can call it:

- **Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

## Read functions

### `quoteExactInputSingle`

**Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

```solidity
function quoteExactInputSingle(
    tuple(tuple(address currency0, address currency1, uint24 fee, int24 tickSpacing, address hooks) poolKey, bool zeroForOne, uint128 exactAmount, bytes hookData) params
) external returns (uint256 amountOut, uint256 gasEstimate);
```

Selector `0xaa9d21cb` (`quoteExactInputSingle(((address,address,uint24,int24,address),bool,uint128,bytes))`).
