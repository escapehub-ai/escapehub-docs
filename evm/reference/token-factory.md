---
title: "TokenFactory reference"
description: "The integrator interface of TokenFactory: every function, event and error in its published ABI."
---

The factory that creates every coin, one per network. It deploys each coin with its bonding-curve market and holds the global stop.

Its address on each network is on the [Base](../base.md#tokenfactory) and [Robinhood Chain](../robinhood.md#tokenfactory) pages.

The published ABI is [`TokenFactory.json`](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/abi/v1/TokenFactory.json).

Each function is labeled with who can call it:

- **Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.
- **Public:** any wallet can call it.
- **Coin creator:** only the coin's creator can call it. A create call makes its caller the creator.

## Read functions

### `computeStagedTokenAddress`

**Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

```solidity
function computeStagedTokenAddress(Launch launch) external view returns (address);

struct Launch {
    address creator;
    string name;
    string symbol;
    string metadataURI;
    uint8 feeRouting;
    bytes32 nonce;
}
```

Selector `0x5e392767` (`computeStagedTokenAddress((address,string,string,string,uint8,bytes32))`).

### `computeTokenAddress`

**Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

```solidity
function computeTokenAddress(
    address creator,
    string name,
    string symbol,
    bytes32 nonce
) external view returns (address);
```

Selector `0x535de000` (`computeTokenAddress(address,string,string,bytes32)`).

### `eip712Domain`

**Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

```solidity
function eip712Domain() external view returns (
    bytes1 fields,
    string name,
    string version,
    uint256 chainId,
    address verifyingContract,
    bytes32 salt,
    uint256[] extensions
);
```

Selector `0x84b0196e` (`eip712Domain()`).

### `hashLaunch`

**Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

```solidity
function hashLaunch(Launch launch) external view returns (bytes32 digest);

struct Launch {
    address creator;
    string name;
    string symbol;
    string metadataURI;
    uint8 feeRouting;
    bytes32 nonce;
}
```

Selector `0xa4ed2344` (`hashLaunch((address,string,string,string,uint8,bytes32))`).

### `quoteInitialBuy`

**Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

```solidity
function quoteInitialBuy(uint256 buyAmountWei) external view returns (uint256 tokensOut);
```

Selector `0xd425e6ea` (`quoteInitialBuy(uint256)`).

### `tokenInitCodeHash`

**Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

```solidity
function tokenInitCodeHash(string name, string symbol) external view returns (bytes32);
```

Selector `0x5a4be637` (`tokenInitCodeHash(string,string)`).

### `tokenToMarket`

**Read:** anyone can call it for free, off chain with `eth_call`. It changes nothing.

```solidity
function tokenToMarket(address token) external view returns (address market);
```

Selector `0xf02db70d` (`tokenToMarket(address)`).

## Public functions

### `createStagedTokenAndBuy`

**Public:** any wallet can call it.

```solidity
function createStagedTokenAndBuy(
    Launch launch,
    bytes creatorSignature,
    uint256 minTokensOut,
    uint256 deadline
) external payable returns (address token, address market);

struct Launch {
    address creator;
    string name;
    string symbol;
    string metadataURI;
    uint8 feeRouting;
    bytes32 nonce;
}
```

Selector `0x2f27ee5a` (`createStagedTokenAndBuy((address,string,string,string,uint8,bytes32),bytes,uint256,uint256)`).

## Coin creator functions

### `createToken`

**Coin creator:** only the coin's creator can call it. A create call makes its caller the creator.

```solidity
function createToken(
    string name,
    string symbol,
    string metadataURI,
    uint8 feeRouting,
    bytes32 nonce
) external returns (address token, address market);
```

Selector `0x8b29cf84` (`createToken(string,string,string,uint8,bytes32)`).

### `createTokenAndBuy`

**Coin creator:** only the coin's creator can call it. A create call makes its caller the creator.

```solidity
function createTokenAndBuy(
    string name,
    string symbol,
    string metadataURI,
    uint256 buyAmountWei,
    uint256 minTokensOut,
    uint8 feeRouting,
    bytes32 nonce
) external payable returns (address token, address market);
```

Selector `0x45e43baa` (`createTokenAndBuy(string,string,string,uint256,uint256,uint8,bytes32)`).

### `createTokenAndBuyWithWhitelist`

**Coin creator:** only the coin's creator can call it. A create call makes its caller the creator.

```solidity
function createTokenAndBuyWithWhitelist(
    string name,
    string symbol,
    string metadataURI,
    uint256 buyAmountWei,
    uint256 minTokensOut,
    uint8 feeRouting,
    address[] whitelist,
    bytes32 nonce
) external payable returns (address token, address market);
```

Selector `0x8d8b02c1` (`createTokenAndBuyWithWhitelist(string,string,string,uint256,uint256,uint8,address[],bytes32)`).

### `createTokenWithWhitelist`

**Coin creator:** only the coin's creator can call it. A create call makes its caller the creator.

```solidity
function createTokenWithWhitelist(
    string name,
    string symbol,
    string metadataURI,
    uint8 feeRouting,
    address[] whitelist,
    bytes32 nonce
) external returns (address token, address market);
```

Selector `0xdb37134f` (`createTokenWithWhitelist(string,string,string,uint8,address[],bytes32)`).

## Events

An event's topic 0 is the keccak256 hash of its signature; its indexed fields are the topics after it.

### `TokenCreated`

```solidity
event TokenCreated(
    address indexed token,
    address indexed market,
    address indexed creator,
    string name,
    string symbol,
    string metadataURI,
    uint256 virtualNativeOffset
);
```

Topic 0 `0x463df9e040f1a9181ece2287496672134faffc6e35d4118f691d4280c8a68ee1` (`TokenCreated(address,address,address,string,string,string,uint256)`). Indexed: `token`, `market`, `creator`.

### `TokenFeeRouting`

```solidity
event TokenFeeRouting(address indexed token, uint8 routing, address indexed feeDestination);
```

Topic 0 `0x428d6923a2919cc4815b04306a69993156af19a3c599b5b71ca869a610c47a5d` (`TokenFeeRouting(address,uint8,address)`). Indexed: `token`, `feeDestination`.

### `WhitelistSet`

```solidity
event WhitelistSet(
    address indexed token,
    address indexed creator,
    address[] addresses,
    uint256 timestamp
);
```

Topic 0 `0x00d778f685beaaa51be0fad90abe9416fc6147c5b7c1add305b0306e57bfb144` (`WhitelistSet(address,address,address[],uint256)`). Indexed: `token`, `creator`.

## Errors

A revert carries the error's selector followed by its ABI-encoded arguments.

### `ChecksumSuffixNotUpperE5C`

```solidity
error ChecksumSuffixNotUpperE5C();
```

Selector `0x5dd82f16` (`ChecksumSuffixNotUpperE5C()`).

### `ContractPaused`

```solidity
error ContractPaused();
```

Selector `0xab35696f` (`ContractPaused()`).

### `Create2Mismatch`

```solidity
error Create2Mismatch();
```

Selector `0xcea6dd60` (`Create2Mismatch()`).

### `Expired`

```solidity
error Expired();
```

Selector `0x203d82d8` (`Expired()`).

### `InsufficientValue`

```solidity
error InsufficientValue(uint256 required, uint256 provided);
```

Selector `0x7040b58c` (`InsufficientValue(uint256,uint256)`).

### `InvalidCreator`

```solidity
error InvalidCreator();
```

Selector `0xcb6e5344` (`InvalidCreator()`).

### `InvalidCreatorSignature`

```solidity
error InvalidCreatorSignature();
```

Selector `0x04a08041` (`InvalidCreatorSignature()`).

### `InvalidFeeRouting`

```solidity
error InvalidFeeRouting(uint8 routing);
```

Selector `0xda29b0b6` (`InvalidFeeRouting(uint8)`).

### `InvalidName`

```solidity
error InvalidName();
```

Selector `0x430f13b3` (`InvalidName()`).

### `InvalidSymbol`

```solidity
error InvalidSymbol();
```

Selector `0x04119bc4` (`InvalidSymbol()`).

### `RefundFailed`

```solidity
error RefundFailed();
```

Selector `0xf0c49d44` (`RefundFailed()`).

### `StagedPurchaseRequired`

```solidity
error StagedPurchaseRequired();
```

Selector `0xef957312` (`StagedPurchaseRequired()`).

### `StagedTokenAlreadyCreated`

```solidity
error StagedTokenAlreadyCreated(address token);
```

Selector `0xb628c4d2` (`StagedTokenAlreadyCreated(address)`).

### `SuffixNotE5C`

```solidity
error SuffixNotE5C();
```

Selector `0x720cf4b2` (`SuffixNotE5C()`).
