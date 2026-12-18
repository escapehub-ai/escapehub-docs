---
title: "Escape Fee reference"
description: "Every instruction, account type, event and error of Escape Fee, read from its released IDL."
---

Program id `EscapeFezQneK4bXRhcaBW19qQNj2xLJpaJX9pouM6C1`. Routes each trade's creator fee: Cashback to the trader, or Sharing to the coin's fee vault.

The released IDL is [`escape_fee.json`](https://github.com/escapehub-ai/escapehub-docs/blob/main/solana/idl/escape_fee.json).

Each instruction is labeled with who can call it:

- **Public:** any wallet can call it.
- **Sharing admin:** signed by the coin's Sharing admin, its creator until the role is handed over.
- **Sharing recipient:** signed by one of the coin's Sharing recipients.
- **Admin only:** reserved for EscapeHub's administration keys. The program refuses any other signer.
- **Program to program:** called only by another EscapeHub program through CPI, never directly.

## Instructions

Each instruction's table lists its accounts in order. **Flags** says whether an account is writable and whether it must sign. A dash (—) means the account is read-only and needs no signature.

### `claim_cashback`

**Public:** any wallet can call it.

Arguments: none.

| # | Account | Flags | Address or seeds |
|---|---|---|---|
| 0 | `user_cashback_accumulator` | Writable | PDA `["user_cashback", user]` |
| 1 | `user` | Writable |  |
| 2 | `cranker` | Signer |  |
| 3 | `event_authority` | — | PDA `["__event_authority"]` |
| 4 | `program` | — |  |

### `claim_sharing`

**Sharing recipient:** signed by one of the coin's Sharing recipients.

Arguments: none.

| # | Account | Flags | Address or seeds |
|---|---|---|---|
| 0 | `fee_vault` | Writable | PDA `["fee-vault", token_mint]` |
| 1 | `token_mint` | — |  |
| 2 | `recipient` | Writable · Signer |  |
| 3 | `event_authority` | — | PDA `["__event_authority"]` |
| 4 | `program` | — |  |

### `deposit_fee`

**Program to program:** called only by another EscapeHub program through CPI, never directly.

Arguments: `params: DepositFeeParams`.

| # | Account | Flags | Address or seeds |
|---|---|---|---|
| 0 | `fee_router_config` | — | PDA `["fee_router"]` |
| 1 | `caller_authority` | Signer |  |
| 2 | `routing_config` | — | PDA `["routing_config", mint]` |
| 3 | `mint` | — |  |
| 4 | `creator_fee_destination` | Writable |  |
| 5 | `trader` | Writable · Signer |  |
| 6 | `system_program` | — | System program (`11111111111111111111111111111111`) |
| 7 | `event_authority` | — | PDA `["__event_authority"]` |
| 8 | `program` | — |  |

### `freeze_sharing_admin`

**Sharing admin:** signed by the coin's Sharing admin, its creator until the role is handed over.

Arguments: none.

| # | Account | Flags | Address or seeds |
|---|---|---|---|
| 0 | `fee_vault` | Writable | PDA `["fee-vault", token_mint]` |
| 1 | `token_mint` | — |  |
| 2 | `admin` | Signer |  |
| 3 | `event_authority` | — | PDA `["__event_authority"]` |
| 4 | `program` | — |  |

### `init_routing_config`

**Program to program:** called only by another EscapeHub program through CPI, never directly.

Arguments: `params: InitRoutingConfigParams`.

| # | Account | Flags | Address or seeds |
|---|---|---|---|
| 0 | `fee_router_config` | — | PDA `["fee_router"]` |
| 1 | `caller_authority` | Signer |  |
| 2 | `routing_config` | Writable | PDA `["routing_config", mint]` |
| 3 | `mint` | — |  |
| 4 | `fee_vault` (optional) | Writable | PDA `["fee-vault", mint]` |
| 5 | `payer` | Writable · Signer |  |
| 6 | `system_program` | — | System program (`11111111111111111111111111111111`) |
| 7 | `event_authority` | — | PDA `["__event_authority"]` |
| 8 | `program` | — |  |

### `initialize_fee_router_config`

**Admin only:** reserved for EscapeHub's administration keys. The program refuses any other signer.

Arguments: none.

| # | Account | Flags | Address or seeds |
|---|---|---|---|
| 0 | `fee_router_config` | Writable | PDA `["fee_router"]` |
| 1 | `authority` | Writable · Signer |  |
| 2 | `program` | — | Escape Fee (`EscapeFezQneK4bXRhcaBW19qQNj2xLJpaJX9pouM6C1`) |
| 3 | `program_data` | — |  |
| 4 | `system_program` | — | System program (`11111111111111111111111111111111`) |
| 5 | `event_authority` | — | PDA `["__event_authority"]` |

### `set_allocations`

**Sharing admin:** signed by the coin's Sharing admin, its creator until the role is handed over.

Arguments: `params: SetAllocationsParams`.

| # | Account | Flags | Address or seeds |
|---|---|---|---|
| 0 | `fee_vault` | Writable | PDA `["fee-vault", token_mint]` |
| 1 | `routing_config` | — | PDA `["routing_config", token_mint]` |
| 2 | `token_mint` | — |  |
| 3 | `creator` | Signer |  |
| 4 | `event_authority` | — | PDA `["__event_authority"]` |
| 5 | `program` | — |  |

### `transfer_sharing_admin`

**Sharing admin:** signed by the coin's Sharing admin, its creator until the role is handed over.

Arguments: `new_admin: pubkey`.

| # | Account | Flags | Address or seeds |
|---|---|---|---|
| 0 | `fee_vault` | Writable | PDA `["fee-vault", token_mint]` |
| 1 | `token_mint` | — |  |
| 2 | `admin` | Signer |  |
| 3 | `event_authority` | — | PDA `["__event_authority"]` |
| 4 | `program` | — |  |

## Account types

### `FeeRouterConfig`

| Field | Type |
|---|---|
| `escape_curve_cpi_authority` | `pubkey` |
| `escape_swap_cpi_authority` | `pubkey` |
| `bump` | `u8` |

### `FeeVault`

| Field | Type |
|---|---|
| `token_mint` | `pubkey` |
| `admin` | `pubkey` |
| `frozen` | `bool` |
| `allocations` | `Vec<Allocation>` |
| `balances` | `Vec<RecipientBalance>` |
| `bump` | `u8` |

### `RoutingConfig`

| Field | Type |
|---|---|
| `mint` | `pubkey` |
| `routing` | `CreatorFeeRouting` |
| `fee_vault` | `pubkey` |
| `bump` | `u8` |

### `UserCashbackAccumulator`

| Field | Type |
|---|---|
| `user` | `pubkey` |
| `accrued` | `u64` |
| `claimed` | `u64` |
| `initialized` | `bool` |
| `bump` | `u8` |

## Events

The program emits each event as a self-CPI event instruction whose only account is its event authority.

### `AllocationsUpdated`

| Field | Type |
|---|---|
| `token_mint` | `pubkey` |
| `admin` | `pubkey` |
| `allocations` | `Vec<Allocation>` |
| `timestamp` | `i64` |

### `CashbackClaimed`

| Field | Type |
|---|---|
| `user` | `pubkey` |
| `amount` | `u64` |
| `total_claimed` | `u64` |
| `timestamp` | `i64` |

### `CreatorFeeDeposited`

| Field | Type |
|---|---|
| `mint` | `pubkey` |
| `trader` | `pubkey` |
| `source` | `DepositSource` |
| `routing` | `CreatorFeeRouting` |
| `amount` | `u64` |
| `destination_total_after` | `u64` |
| `sharing_recipients` | `Vec<pubkey>` |
| `sharing_claimable_after` | `Vec<u64>` |
| `timestamp` | `i64` |

### `FeeRouterConfigInitialized`

| Field | Type |
|---|---|
| `escape_curve_cpi_authority` | `pubkey` |
| `escape_swap_cpi_authority` | `pubkey` |
| `timestamp` | `i64` |

### `RoutingConfigInitialized`

| Field | Type |
|---|---|
| `mint` | `pubkey` |
| `creator` | `pubkey` |
| `routing` | `CreatorFeeRouting` |
| `timestamp` | `i64` |

### `SharingAdminTransferred`

| Field | Type |
|---|---|
| `token_mint` | `pubkey` |
| `old_admin` | `pubkey` |
| `new_admin` | `pubkey` |
| `timestamp` | `i64` |

### `SharingAllocationsFrozen`

| Field | Type |
|---|---|
| `token_mint` | `pubkey` |
| `admin` | `pubkey` |
| `timestamp` | `i64` |

### `SharingClaimed`

| Field | Type |
|---|---|
| `mint` | `pubkey` |
| `recipient` | `pubkey` |
| `amount` | `u64` |
| `timestamp` | `i64` |

## Errors

| Code | Name | Message |
|---|---|---|
| 6000 | `Unauthorized` | Unauthorized — caller is not the authority |
| 6001 | `MathOverflow` | Math overflow |
| 6002 | `TooManyAllocations` | Too many allocations — maximum is 10 |
| 6003 | `EmptyAllocations` | Allocations cannot be empty |
| 6004 | `AllocationsMustSumTo10000` | Allocation shares must sum to exactly 10000 basis points |
| 6005 | `DuplicateRecipient` | Duplicate recipient in allocations |
| 6006 | `ZeroShareNotAllowed` | Zero share is not allowed |
| 6007 | `NotAnAllocationRecipient` | Caller is not an allocation recipient |
| 6008 | `NothingToClaim` | Nothing to claim — all entitled fees already claimed |
| 6009 | `ZeroAmount` | Amount must be greater than zero |
| 6010 | `InsufficientVaultBalance` | Vault balance insufficient for remaining claims |
| 6011 | `UnauthorizedCaller` | Caller is not authorized for this operation |
| 6012 | `CallerNotAllowlisted` | Caller is not one of the two programs fixed at deployment (escape_curve, escape_swap) |
| 6013 | `NotACpi` | Instruction must be invoked via CPI |
| 6014 | `RoutingIsCashback` | Routing is Cashback — sharing operation rejected |
| 6015 | `RoutingAccountsMismatch` | Supplied accounts do not match the routing variant |
| 6016 | `SharingFrozen` | Sharing allocations are frozen and immutable |
| 6017 | `SourceCallerMismatch` | Declared deposit source does not match the caller's fixed source |
| 6018 | `RecipientNotWritable` | A leaver-payout recipient account is not writable |
| 6019 | `NotProgramUpgradeAuthority` | Signer is not the program upgrade authority |
| 6020 | `InvalidFeeDestinationOwner` | creator_fee_destination is not owned by the expected program |
| 6021 | `FeeDestinationPdaMismatch` | creator_fee_destination does not match the PDA derived for the routing mode |
| 6022 | `FeeDestinationTypeMismatch` | creator_fee_destination has the wrong size/discriminator/state for the routing mode |
| 6023 | `ZeroRecipient` | Allocation recipient must not be the zero/system pubkey — credited fees would be permanently unclaimable |
| 6024 | `InvalidCreator` | Coin creator must not be the default (all-zero) address |
| 6025 | `AccountSizeMismatch` | Account data is not the exact size of its account type |
