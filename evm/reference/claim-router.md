---
title: "ClaimRouter reference"
description: "The integrator interface of ClaimRouter: every function, event and error in its published ABI."
---

One per network. It claims a wallet's Sharing fees from several coins' FeeSplitters in one transaction.

Its address on each network is on the [Base](../base.md#claimrouter) and [Robinhood Chain](../robinhood.md#claimrouter) pages.

The published ABI is [`ClaimRouter.json`](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/abi/v1/ClaimRouter.json).

Each function is labeled with who can call it:

- **Public:** any wallet can call it.

## Public functions

### `claimAll`

**Public:** any wallet can call it.

```solidity
function claimAll(address[] targets) external;
```

Selector `0x1e2de0d1` (`claimAll(address[])`).

## Errors

A revert carries the error's selector followed by its ABI-encoded arguments.

### `ClaimFailed`

```solidity
error ClaimFailed(address target);
```

Selector `0x7775c359` (`ClaimFailed(address)`).
