---
title: "Escape Curve reference"
description: "Every instruction, account type, event and error of Escape Curve, read from its released IDL."
---

Program id `EscapeCu75SSPg24kyh7R6NvwgMUT8QEpCLY6kKHYCeD`. The bonding curve every coin launches and trades on until it graduates.

The released IDL is [`escape_curve.json`](https://github.com/escapehub-ai/escapehub-docs/blob/main/solana/idl/escape_curve.json).

Each instruction is labeled with who can call it:

- **Public:** any wallet can call it.
- **Coin creator:** signed by the coin's creator.
- **Admin only:** reserved for EscapeHub's administration keys. The program refuses any other signer.

## Instructions

Each instruction's table lists its accounts in order. **Flags** says whether an account is writable and whether it must sign. A dash (—) means the account is read-only and needs no signature.

### `accept_authority`

**Admin only:** reserved for EscapeHub's administration keys. The program refuses any other signer.

Arguments: none.

| # | Account | Flags | Address or seeds |
|---|---|---|---|
| 0 | `global_config` | Writable | PDA `["curve_config"]` |
| 1 | `new_authority` | Signer |  |
| 2 | `event_authority` | — | PDA `["__event_authority"]` |
| 3 | `program` | — |  |

### `buy`

**Public:** any wallet can call it.

Arguments: `params: BuyParams`.

| # | Account | Flags | Address or seeds |
|---|---|---|---|
| 0 | `global_config` | — | PDA `["curve_config"]` |
| 1 | `bonding_curve` | Writable | PDA `["bonding-curve", token_mint]` |
| 2 | `curve_vault` | Writable | PDA `["curve-vault", token_mint]` |
| 3 | `token_vault` | Writable |  |
| 4 | `buyer_token_account` | Writable |  |
| 5 | `buyer` | Writable · Signer |  |
| 6 | `token_mint` | Writable |  |
| 7 | `fee_recipient` | Writable |  |
| 8 | `fee_program` | — | Escape Fee (`EscapeFezQneK4bXRhcaBW19qQNj2xLJpaJX9pouM6C1`) |
| 9 | `fee_router_config` | — |  |
| 10 | `cpi_authority` | — | PDA `["cpi_authority"]` |
| 11 | `routing_config` | — |  |
| 12 | `creator_fee_destination` | Writable |  |
| 13 | `escape_swap_program` | — | EscapeSwap (`EscapeSwCMQocQoabyGaXDyN1BmhCR6orUV7kmxFRmY`) |
| 14 | `escape_swap_global_config` | — |  |
| 15 | `escape_swap_authority` | — |  |
| 16 | `pool_state` | Writable |  |
| 17 | `lp_mint` | Writable |  |
| 18 | `curve_lp_token` | Writable |  |
| 19 | `base_vault` | Writable |  |
| 20 | `quote_vault` | Writable |  |
| 21 | `wsol_mint` | — | Wrapped SOL mint (`So11111111111111111111111111111111111111112`) |
| 22 | `quote_token_program` | — |  |
| 23 | `token_2022_program` | — | Token-2022 program (`TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb`) |
| 24 | `associated_token_program` | — | Associated Token program (`ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL`) |
| 25 | `system_program` | — | System program (`11111111111111111111111111111111`) |
| 26 | `whitelist` (optional) | — | PDA `["whitelist", token_mint]` |
| 27 | `fee_event_authority` | — |  |
| 28 | `event_authority` | — | PDA `["__event_authority"]` |
| 29 | `program` | — |  |

### `close_whitelist`

**Coin creator:** signed by the coin's creator.

Arguments: none.

| # | Account | Flags | Address or seeds |
|---|---|---|---|
| 0 | `bonding_curve` | — | PDA `["bonding-curve", token_mint]` |
| 1 | `whitelist` | Writable | PDA `["whitelist", token_mint]` |
| 2 | `creator` | Writable · Signer |  |
| 3 | `event_authority` | — | PDA `["__event_authority"]` |
| 4 | `program` | — |  |

### `create`

**Coin creator:** signed by the coin's creator.

Arguments: `params: CreateParams`.

| # | Account | Flags | Address or seeds |
|---|---|---|---|
| 0 | `global_config` | — | PDA `["curve_config"]` |
| 1 | `creator` | Writable · Signer |  |
| 2 | `token_mint` | Writable | PDA `["mint", "v1", creator, nonce (argument)]` |
| 3 | `bonding_curve` | Writable | PDA `["bonding-curve", token_mint]` |
| 4 | `curve_vault` | Writable | PDA `["curve-vault", token_mint]` |
| 5 | `token_vault` | Writable |  |
| 6 | `cpi_authority` | — | PDA `["cpi_authority"]` |
| 7 | `fee_program` | — | Escape Fee (`EscapeFezQneK4bXRhcaBW19qQNj2xLJpaJX9pouM6C1`) |
| 8 | `fee_router_config` | — |  |
| 9 | `routing_config` | Writable |  |
| 10 | `fee_vault` (optional) | Writable |  |
| 11 | `token_program` | — |  |
| 12 | `associated_token_program` | — | Associated Token program (`ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL`) |
| 13 | `system_program` | — | System program (`11111111111111111111111111111111`) |
| 14 | `whitelist` (optional) | Writable | PDA `["whitelist", token_mint]` |
| 15 | `fee_event_authority` | — |  |
| 16 | `event_authority` | — | PDA `["__event_authority"]` |
| 17 | `program` | — |  |

### `create_staged_and_buy`

**Public:** any wallet can call it.

Arguments: `params: CreateStagedAndBuyParams`.

| # | Account | Flags | Address or seeds |
|---|---|---|---|
| 0 | `global_config` | — | PDA `["curve_config"]` |
| 1 | `payer` | Writable · Signer |  |
| 2 | `token_mint` | Writable |  |
| 3 | `bonding_curve` | Writable | PDA `["bonding-curve", token_mint]` |
| 4 | `curve_vault` | Writable | PDA `["curve-vault", token_mint]` |
| 5 | `token_vault` | Writable |  |
| 6 | `buyer_token_account` | Writable |  |
| 7 | `cpi_authority` | — | PDA `["cpi_authority"]` |
| 8 | `fee_program` | — | Escape Fee (`EscapeFezQneK4bXRhcaBW19qQNj2xLJpaJX9pouM6C1`) |
| 9 | `fee_router_config` | — |  |
| 10 | `routing_config` | Writable |  |
| 11 | `fee_vault` (optional) | Writable |  |
| 12 | `fee_recipient` | Writable |  |
| 13 | `creator_fee_destination` | Writable |  |
| 14 | `escape_swap_program` | — | EscapeSwap (`EscapeSwCMQocQoabyGaXDyN1BmhCR6orUV7kmxFRmY`) |
| 15 | `escape_swap_global_config` | — |  |
| 16 | `escape_swap_authority` | — |  |
| 17 | `pool_state` | Writable |  |
| 18 | `lp_mint` | Writable |  |
| 19 | `curve_lp_token` | Writable |  |
| 20 | `base_vault` | Writable |  |
| 21 | `quote_vault` | Writable |  |
| 22 | `wsol_mint` | — | Wrapped SOL mint (`So11111111111111111111111111111111111111112`) |
| 23 | `quote_token_program` | — |  |
| 24 | `token_2022_program` | — | Token-2022 program (`TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb`) |
| 25 | `associated_token_program` | — | Associated Token program (`ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL`) |
| 26 | `system_program` | — | System program (`11111111111111111111111111111111`) |
| 27 | `fee_event_authority` | — |  |
| 28 | `instructions_sysvar` | — | Instructions sysvar (`Sysvar1nstructions1111111111111111111111111`) |
| 29 | `event_authority` | — | PDA `["__event_authority"]` |
| 30 | `program` | — |  |

### `initialize`

**Admin only:** reserved for EscapeHub's administration keys. The program refuses any other signer.

Arguments: `params: InitializeParams`.

| # | Account | Flags | Address or seeds |
|---|---|---|---|
| 0 | `global_config` | Writable | PDA `["curve_config"]` |
| 1 | `authority` | Writable · Signer |  |
| 2 | `program` | — | Escape Curve (`EscapeCu75SSPg24kyh7R6NvwgMUT8QEpCLY6kKHYCeD`) |
| 3 | `program_data` | — |  |
| 4 | `system_program` | — | System program (`11111111111111111111111111111111`) |
| 5 | `event_authority` | — | PDA `["__event_authority"]` |

### `open_and_close_whitelist`

**Coin creator:** signed by the coin's creator.

Arguments: none.

| # | Account | Flags | Address or seeds |
|---|---|---|---|
| 0 | `bonding_curve` | Writable | PDA `["bonding-curve", token_mint]` |
| 1 | `whitelist` | Writable | PDA `["whitelist", token_mint]` |
| 2 | `creator` | Writable · Signer |  |
| 3 | `event_authority` | — | PDA `["__event_authority"]` |
| 4 | `program` | — |  |

### `pause`

**Admin only:** reserved for EscapeHub's administration keys. The program refuses any other signer.

Arguments: none.

| # | Account | Flags | Address or seeds |
|---|---|---|---|
| 0 | `global_config` | Writable | PDA `["curve_config"]` |
| 1 | `authority` | Signer |  |
| 2 | `event_authority` | — | PDA `["__event_authority"]` |
| 3 | `program` | — |  |

### `propose_authority`

**Admin only:** reserved for EscapeHub's administration keys. The program refuses any other signer.

Arguments: `new_authority: pubkey`.

| # | Account | Flags | Address or seeds |
|---|---|---|---|
| 0 | `global_config` | Writable | PDA `["curve_config"]` |
| 1 | `authority` | Signer |  |
| 2 | `event_authority` | — | PDA `["__event_authority"]` |
| 3 | `program` | — |  |

### `sell`

**Public:** any wallet can call it.

Arguments: `params: SellParams`.

| # | Account | Flags | Address or seeds |
|---|---|---|---|
| 0 | `global_config` | — | PDA `["curve_config"]` |
| 1 | `bonding_curve` | Writable | PDA `["bonding-curve", token_mint]` |
| 2 | `curve_vault` | Writable | PDA `["curve-vault", token_mint]` |
| 3 | `token_vault` | Writable |  |
| 4 | `seller_token_account` | Writable |  |
| 5 | `seller` | Writable · Signer |  |
| 6 | `token_mint` | Writable |  |
| 7 | `fee_recipient` | Writable |  |
| 8 | `fee_program` | — | Escape Fee (`EscapeFezQneK4bXRhcaBW19qQNj2xLJpaJX9pouM6C1`) |
| 9 | `fee_router_config` | — |  |
| 10 | `cpi_authority` | — | PDA `["cpi_authority"]` |
| 11 | `routing_config` | — |  |
| 12 | `creator_fee_destination` | Writable |  |
| 13 | `token_2022_program` | — | Token-2022 program (`TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb`) |
| 14 | `system_program` | — | System program (`11111111111111111111111111111111`) |
| 15 | `fee_event_authority` | — |  |
| 16 | `event_authority` | — | PDA `["__event_authority"]` |
| 17 | `program` | — |  |

### `unpause`

**Admin only:** reserved for EscapeHub's administration keys. The program refuses any other signer.

Arguments: none.

| # | Account | Flags | Address or seeds |
|---|---|---|---|
| 0 | `global_config` | Writable | PDA `["curve_config"]` |
| 1 | `authority` | Signer |  |
| 2 | `escape_swap_global_config` | — | PDA `["swap_config"]` under EscapeSwap (`EscapeSwCMQocQoabyGaXDyN1BmhCR6orUV7kmxFRmY`) |
| 3 | `fee_router_config` | — | PDA `["fee_router"]` under Escape Fee (`EscapeFezQneK4bXRhcaBW19qQNj2xLJpaJX9pouM6C1`) |
| 4 | `event_authority` | — | PDA `["__event_authority"]` |
| 5 | `program` | — |  |

### `update_protocol_treasuries`

**Admin only:** reserved for EscapeHub's administration keys. The program refuses any other signer.

Arguments: `params: UpdateProtocolTreasuriesParams`.

| # | Account | Flags | Address or seeds |
|---|---|---|---|
| 0 | `global_config` | Writable | PDA `["curve_config"]` |
| 1 | `authority` | Signer |  |
| 2 | `event_authority` | — | PDA `["__event_authority"]` |
| 3 | `program` | — |  |

## Account types

### `BondingCurve`

| Field | Type |
|---|---|
| `token_mint` | `pubkey` |
| `creator` | `pubkey` |
| `sol_reserve` | `u64` |
| `token_reserve` | `u64` |
| `virtual_sol_reserve` | `u64` |
| `virtual_token_reserve` | `u64` |
| `is_graduated` | `bool` |
| `bump` | `u8` |
| `curve_vault_bump` | `u8` |
| `lp_reserve_tokens` | `u64` |
| `whitelist_mode` | `u8` |
| `protocol_fee_bps` | `u16` |
| `creator_fee_bps` | `u16` |

### `GlobalConfig`

| Field | Type |
|---|---|
| `authority` | `pubkey` |
| `pending_authority` | `pubkey` |
| `initial_token_supply` | `u64` |
| `initial_virtual_sol` | `u64` |
| `token_decimals` | `u8` |
| `paused` | `bool` |
| `bump` | `u8` |
| `initial_virtual_token_reserves` | `u64` |
| `initial_real_token_reserves` | `u64` |
| `lp_reserve_tokens` | `u64` |
| `protocol_treasuries` | `Vec<pubkey>` |

### `Whitelist`

| Field | Type |
|---|---|
| `token_mint` | `pubkey` |
| `creator` | `pubkey` |
| `bump` | `u8` |
| `addresses` | `Vec<pubkey>` |

## Events

The program emits each event as a self-CPI event instruction whose only account is its event authority.

### `CurveAuthorityProposed`

| Field | Type |
|---|---|
| `authority` | `pubkey` |
| `pending_authority` | `pubkey` |
| `timestamp` | `i64` |

### `CurveAuthorityTransferred`

| Field | Type |
|---|---|
| `previous_authority` | `pubkey` |
| `new_authority` | `pubkey` |
| `timestamp` | `i64` |

### `CurveConfigInitialized`

| Field | Type |
|---|---|
| `authority` | `pubkey` |
| `initial_token_supply` | `u64` |
| `initial_virtual_sol` | `u64` |
| `token_decimals` | `u8` |
| `initial_virtual_token_reserves` | `u64` |
| `initial_real_token_reserves` | `u64` |
| `lp_reserve_tokens` | `u64` |
| `protocol_treasuries` | `Vec<pubkey>` |
| `paused` | `bool` |
| `timestamp` | `i64` |

### `CurvePauseChanged`

| Field | Type |
|---|---|
| `authority` | `pubkey` |
| `paused` | `bool` |
| `timestamp` | `i64` |

### `GraduationEvent`

| Field | Type |
|---|---|
| `mint` | `pubkey` |
| `sol_reserve` | `u64` |
| `token_reserve` | `u64` |
| `creator` | `pubkey` |
| `pool` | `pubkey` |
| `base_reserve` | `u64` |
| `quote_reserve` | `u64` |
| `timestamp` | `i64` |

### `ProtocolTreasuriesUpdated`

| Field | Type |
|---|---|
| `authority` | `pubkey` |
| `treasuries` | `Vec<pubkey>` |
| `timestamp` | `i64` |

### `TokenCreated`

| Field | Type |
|---|---|
| `mint` | `pubkey` |
| `creator` | `pubkey` |
| `name` | `string` |
| `symbol` | `string` |
| `uri` | `string` |
| `initial_token_supply` | `u64` |
| `initial_virtual_sol` | `u64` |
| `token_decimals` | `u8` |
| `initial_virtual_token_reserves` | `u64` |
| `initial_real_token_reserves` | `u64` |
| `lp_reserve_tokens` | `u64` |
| `protocol_fee_bps` | `u16` |
| `creator_fee_bps` | `u16` |
| `timestamp` | `i64` |

### `TradeEvent`

| Field | Type |
|---|---|
| `mint` | `pubkey` |
| `trader` | `pubkey` |
| `is_buy` | `bool` |
| `sol_amount` | `u64` |
| `token_amount` | `u64` |
| `fee` | `u64` |
| `sol_reserve` | `u64` |
| `token_reserve` | `u64` |
| `timestamp` | `i64` |

### `WhitelistClosed`

| Field | Type |
|---|---|
| `mint` | `pubkey` |
| `creator` | `pubkey` |
| `timestamp` | `i64` |

### `WhitelistCreated`

| Field | Type |
|---|---|
| `mint` | `pubkey` |
| `creator` | `pubkey` |
| `addresses` | `Vec<pubkey>` |
| `timestamp` | `i64` |

### `WhitelistOpenedToPublic`

| Field | Type |
|---|---|
| `mint` | `pubkey` |
| `creator` | `pubkey` |
| `timestamp` | `i64` |

## Errors

| Code | Name | Message |
|---|---|---|
| 6000 | `Unauthorized` | Unauthorized — caller is not the authority |
| 6001 | `NotProgramUpgradeAuthority` | Caller is not the program upgrade authority |
| 6002 | `ZeroAmount` | Amount must be greater than zero |
| 6003 | `InvalidTokenDecimals` | Invalid token decimals — must be between 0 and 9 |
| 6004 | `NameTooLong` | Token name exceeds maximum length of 32 characters |
| 6005 | `SymbolTooLong` | Token symbol exceeds maximum length of 10 characters |
| 6006 | `NameEmpty` | Token name must not be empty |
| 6007 | `SymbolEmpty` | Token symbol must not be empty |
| 6008 | `InvalidTokenMint` | Invalid token mint — does not match bonding curve |
| 6009 | `InvalidWsolMint` | Invalid WSOL mint address |
| 6010 | `InvalidMintPda` | Invalid mint PDA — does not match the address derived from (creator, nonce, bump) |
| 6011 | `MintSuffixNotHub` | Mint address does not end in the required `hub` suffix |
| 6012 | `EmptyProtocolTreasuries` | Protocol treasury list must not be empty |
| 6013 | `TooManyProtocolTreasuries` | Protocol treasury list exceeds the maximum allowed entries |
| 6014 | `DuplicateProtocolTreasury` | Duplicate protocol treasury in the list |
| 6015 | `DefaultProtocolTreasury` | Protocol treasury list must not contain the default (all-zero) address |
| 6016 | `ProtocolTreasuryNotAllowlisted` | Protocol fee recipient is not in the treasury allowlist |
| 6017 | `InsufficientFunds` | Insufficient funds in reserve |
| 6018 | `InsufficientLiquidity` | Insufficient liquidity for this trade |
| 6019 | `SlippageExceeded` | Slippage tolerance exceeded — output less than minimum |
| 6020 | `Paused` | Creation and trading are paused |
| 6021 | `AlreadyGraduated` | Token has already graduated |
| 6022 | `GraduationInvariant` | Graduation invariant violated — token_vault balance is below lp_reserve_tokens |
| 6023 | `MathOverflow` | Math overflow in calculation |
| 6024 | `InvalidConfig` | Invalid config — the curve parameters cannot launch a tradable, graduating coin |
| 6025 | `NotWhitelisted` | Buyer is not on this coin's whitelist |
| 6026 | `WhitelistModeInvalid` | Whitelist account state is inconsistent with the requested operation |
| 6027 | `MissingWhitelistAccount` | Whitelist account is required for a gated buy but was not provided |
| 6028 | `WhitelistAlreadyPublic` | Whitelist is already open to the public — the transition is one-way |
| 6029 | `WhitelistNotClosable` | Whitelist cannot be closed while it is still gating buys |
| 6030 | `InvalidTokenVault` | Token vault is not the curve's canonical Token-2022 reserve account |
| 6031 | `CurveVaultFloorMissing` | curve_vault does not hold its rent floor above the tracked reserve |
| 6032 | `StackNotReady` | The EscapeSwap or escape_fee configuration this curve requires is missing or names another program |
| 6033 | `InvalidCreator` | Coin creator must not be the default (all-zero) address |
| 6034 | `InvalidStagedMint` | Token mint is not the staged mint of this creator, these launch details and this nonce |
| 6035 | `CreatorSignatureMissing` | No Ed25519 creator-signature instruction follows this instruction in the transaction |
| 6036 | `CreatorSignatureMalformed` | The creator-signature instruction is not in the canonical single-signature layout |
| 6037 | `CreatorSignatureWrongSigner` | The creator signature is not signed by the coin's creator |
| 6038 | `CreatorSignatureMismatch` | The creator signature does not sign this launch's exact message |
| 6039 | `AccountSizeMismatch` | Account data is not the exact size of its account type |
