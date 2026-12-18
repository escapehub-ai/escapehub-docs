---
title: "Cashback reference"
description: "The integrator interface of Cashback: every function, event and error in its published ABI."
---

The Cashback ledger, one per network. It records what each trader has earned on Cashback coins, and traders claim their Cashback from it.

Its address on each network is on the [Base](../base.md#cashback) and [Robinhood Chain](../robinhood.md#cashback) pages.

The published ABI is [`Cashback.json`](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/abi/v1/Cashback.json).

Each function is labeled with who can call it:

- **Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.
- **Public:** any wallet can call it.

## Read functions

### `accountOf`

**Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

```solidity
function accountOf(address user) external view returns (uint128 accrued, uint128 claimed);
```

Selector `0x8086b8ba` (`accountOf(address)`).

### `claimable`

**Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

```solidity
function claimable(address user) external view returns (uint256);
```

Selector `0x402914f5` (`claimable(address)`).

## Public functions

### `claim`

**Public:** any wallet can call it.

```solidity
function claim() external returns (uint256 amount);
```

Selector `0x4e71d92d` (`claim()`).

### `claimFor`

**Public:** any wallet can call it.

```solidity
function claimFor(address user) external returns (uint256 amount);
```

Selector `0xddeae033` (`claimFor(address)`).

## Events

An event's topic 0 is the keccak256 hash of its signature; its indexed fields are the topics after it.

### `CashbackClaimed`

```solidity
event CashbackClaimed(
    address indexed user,
    uint256 amount,
    uint256 totalAccrued,
    uint256 totalClaimed
);
```

Topic 0 `0xed24e28e35c503b8aaaf0d9e30323c6cf1401a4a55553806848504e357a858e5` (`CashbackClaimed(address,uint256,uint256,uint256)`). Indexed: `user`.

### `CashbackCredited`

```solidity
event CashbackCredited(
    address indexed user,
    uint256 amount,
    uint256 totalAccrued,
    uint256 totalClaimed
);
```

Topic 0 `0x0d95aa0e4924413425d6d481d8d93fb96bd8fff387c5c53a8180c781a2b708af` (`CashbackCredited(address,uint256,uint256,uint256)`). Indexed: `user`.

## Errors

A revert carries the error's selector followed by its ABI-encoded arguments.

### `ETHTransferFailed`

```solidity
error ETHTransferFailed();
```

Selector `0xb12d13eb` (`ETHTransferFailed()`).

### `NothingToClaim`

```solidity
error NothingToClaim();
```

Selector `0x969bf728` (`NothingToClaim()`).

### `ZeroAddress`

```solidity
error ZeroAddress();
```

Selector `0xd92e233d` (`ZeroAddress()`).
