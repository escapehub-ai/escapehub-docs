---
title: "FeeSplitter reference"
description: "The integrator interface of FeeSplitter: every function, event and error in its published ABI."
---

One per Sharing coin: it receives the coin's creator fees and splits them between the coin's recipients, who each claim their share.

The published ABI is [`FeeSplitter.json`](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/abi/v1/FeeSplitter.json).

Each function is labeled with who can call it:

- **Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.
- **Public:** any wallet can call it.
- **Sharing admin:** only the FeeSplitter's owner can call it: the coin's creator until ownership is transferred.

## Read functions

### `claimable`

**Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

```solidity
function claimable(address) external view returns (uint256);
```

Selector `0x402914f5` (`claimable(address)`).

### `frozen`

**Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

```solidity
function frozen() external view returns (bool);
```

Selector `0x054f7d9c` (`frozen()`).

### `getAllocations`

**Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

```solidity
function getAllocations() external view returns (address[] recipients, uint256[] bps);
```

Selector `0x65ed6e23` (`getAllocations()`).

### `owner`

**Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

```solidity
function owner() external view returns (address);
```

Selector `0x8da5cb5b` (`owner()`).

## Public functions

### `claim`

**Public:** any wallet can call it.

```solidity
function claim() external returns (uint256 amount);
```

Selector `0x4e71d92d` (`claim()`).

## Sharing admin functions

### `freezeAllocations`

**Sharing admin:** only the FeeSplitter's owner can call it: the coin's creator until ownership is transferred.

```solidity
function freezeAllocations() external;
```

Selector `0xe472732b` (`freezeAllocations()`).

### `transferOwnership`

**Sharing admin:** only the FeeSplitter's owner can call it: the coin's creator until ownership is transferred.

```solidity
function transferOwnership(address newOwner) external;
```

Selector `0xf2fde38b` (`transferOwnership(address)`).

### `updateAllocations`

**Sharing admin:** only the FeeSplitter's owner can call it: the coin's creator until ownership is transferred.

```solidity
function updateAllocations(address[] recipients, uint256[] bps) external;
```

Selector `0x24add57d` (`updateAllocations(address[],uint256[])`).

## Events

An event's topic 0 is the keccak256 hash of its signature; its indexed fields are the topics after it.

### `Accrued`

```solidity
event Accrued(uint256 amount, address[] recipients, uint256[] claimableAfter);
```

Topic 0 `0xb2808bdcefecccf09255313e054e43a811a59e8b5d41e6f7cc2ab9ae3c961a6d` (`Accrued(uint256,address[],uint256[])`). No indexed fields.

### `AllocationsFrozen`

```solidity
event AllocationsFrozen();
```

Topic 0 `0xcb6e1ba6da86eaca1e8c7ec5684e04b714d3f7740b317250308b23f58b6e0153` (`AllocationsFrozen()`). No indexed fields.

### `AllocationsUpdated`

```solidity
event AllocationsUpdated(address[] recipients, uint256[] bps);
```

Topic 0 `0x73c546126c338d7dc5eafc3f4fe287634924e6af696ca7712706f750a9b8be9b` (`AllocationsUpdated(address[],uint256[])`). No indexed fields.

### `Claimed`

```solidity
event Claimed(address indexed recipient, uint256 amount);
```

Topic 0 `0xd8138f8a3f377c5259ca548e70e4c2de94f129f5a11036a15b69513cba2b426a` (`Claimed(address,uint256)`). Indexed: `recipient`.

### `OwnershipTransferred`

```solidity
event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);
```

Topic 0 `0x8be0079c531659141344cd1fd0a4f28419497f9722a3daafe3b4186f6b6457e0` (`OwnershipTransferred(address,address)`). Indexed: `previousOwner`, `newOwner`.

## Errors

A revert carries the error's selector followed by its ABI-encoded arguments.

### `DuplicateRecipient`

```solidity
error DuplicateRecipient(address recipient);
```

Selector `0x3e918579` (`DuplicateRecipient(address)`).

### `ETHTransferFailed`

```solidity
error ETHTransferFailed();
```

Selector `0xb12d13eb` (`ETHTransferFailed()`).

### `Frozen` error

```solidity
error Frozen();
```

Selector `0xa8cab3d1` (`Frozen()`).

### `InvalidBps`

```solidity
error InvalidBps();
```

Selector `0xc6cc5d7f` (`InvalidBps()`).

### `InvalidBpsSum`

```solidity
error InvalidBpsSum();
```

Selector `0x6f9b4971` (`InvalidBpsSum()`).

### `LengthMismatch`

```solidity
error LengthMismatch();
```

Selector `0xff633a38` (`LengthMismatch()`).

### `NothingToClaim`

```solidity
error NothingToClaim();
```

Selector `0x969bf728` (`NothingToClaim()`).

### `NotOwner`

```solidity
error NotOwner();
```

Selector `0x30cd7471` (`NotOwner()`).

### `TooManyRecipients`

```solidity
error TooManyRecipients();
```

Selector `0x5531b495` (`TooManyRecipients()`).

### `ZeroAddress`

```solidity
error ZeroAddress();
```

Selector `0xd92e233d` (`ZeroAddress()`).
