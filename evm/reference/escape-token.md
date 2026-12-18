---
title: "EscapeToken reference"
description: "The integrator interface of EscapeToken: every function, event and error in its published ABI."
---

The coin itself, one contract per coin: an ERC-20 with a fixed supply and ERC-1363's transferAndCall, which every sell uses.

The published ABI is [`EscapeToken.json`](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/abi/v1/EscapeToken.json).

Each function is labeled with who can call it:

- **Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.
- **Public:** any wallet can call it.

## Read functions

### `allowance`

**Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

```solidity
function allowance(address owner_, address spender) external view returns (uint256);
```

Selector `0xdd62ed3e` (`allowance(address,address)`).

### `balanceOf`

**Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

```solidity
function balanceOf(address account) external view returns (uint256);
```

Selector `0x70a08231` (`balanceOf(address)`).

### `decimals`

**Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

```solidity
function decimals() external pure returns (uint8);
```

Selector `0x313ce567` (`decimals()`).

### `name`

**Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

```solidity
function name() external view returns (string);
```

Selector `0x06fdde03` (`name()`).

### `symbol`

**Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

```solidity
function symbol() external view returns (string);
```

Selector `0x95d89b41` (`symbol()`).

### `totalSupply`

**Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

```solidity
function totalSupply() external view returns (uint256);
```

Selector `0x18160ddd` (`totalSupply()`).

## Public functions

### `approve`

**Public:** any wallet can call it.

```solidity
function approve(address spender, uint256 amount) external returns (bool);
```

Selector `0x095ea7b3` (`approve(address,uint256)`).

### `transfer`

**Public:** any wallet can call it.

```solidity
function transfer(address to, uint256 amount) external returns (bool);
```

Selector `0xa9059cbb` (`transfer(address,uint256)`).

### `transferAndCall`

**Public:** any wallet can call it.

```solidity
function transferAndCall(address to, uint256 value, bytes data) external returns (bool);
```

Selector `0x4000aea0` (`transferAndCall(address,uint256,bytes)`).

### `transferFrom`

**Public:** any wallet can call it.

```solidity
function transferFrom(address from, address to, uint256 amount) external returns (bool);
```

Selector `0x23b872dd` (`transferFrom(address,address,uint256)`).

## Events

An event's topic 0 is the keccak256 hash of its signature; its indexed fields are the topics after it.

### `Approval`

```solidity
event Approval(address indexed owner, address indexed spender, uint256 value);
```

Topic 0 `0x8c5be1e5ebec7d5bd14f71427d1e84f3dd0314c0f7b2291e5b200ac8c7c3b925` (`Approval(address,address,uint256)`). Indexed: `owner`, `spender`.

### `Transfer` event

```solidity
event Transfer(address indexed from, address indexed to, uint256 value);
```

Topic 0 `0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef` (`Transfer(address,address,uint256)`). Indexed: `from`, `to`.

## Errors

A revert carries the error's selector followed by its ABI-encoded arguments.

### `ApproveFromZeroAddress`

```solidity
error ApproveFromZeroAddress();
```

Selector `0xeb3b0835` (`ApproveFromZeroAddress()`).

### `ApproveToZeroAddress`

```solidity
error ApproveToZeroAddress();
```

Selector `0x3b719e18` (`ApproveToZeroAddress()`).

### `InsufficientAllowance`

```solidity
error InsufficientAllowance(uint256 allowance, uint256 amount);
```

Selector `0x2a1b2dd8` (`InsufficientAllowance(uint256,uint256)`).

### `InsufficientBalance`

```solidity
error InsufficientBalance(uint256 balance, uint256 amount);
```

Selector `0xcf479181` (`InsufficientBalance(uint256,uint256)`).

### `InvalidReceiverReturn`

```solidity
error InvalidReceiverReturn();
```

Selector `0xcef5a3e1` (`InvalidReceiverReturn()`).

### `TransferAndCallToEOA`

```solidity
error TransferAndCallToEOA();
```

Selector `0x1f7b9702` (`TransferAndCallToEOA()`).

### `TransferFromZeroAddress`

```solidity
error TransferFromZeroAddress();
```

Selector `0x160fca8a` (`TransferFromZeroAddress()`).

### `TransferToZeroAddress`

```solidity
error TransferToZeroAddress();
```

Selector `0xea553b34` (`TransferToZeroAddress()`).
