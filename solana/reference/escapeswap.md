---
title: "EscapeSwap reference"
description: "Every instruction, account type, event and error of EscapeSwap, read from its released IDL."
---

Program id `EscapeSwCMQocQoabyGaXDyN1BmhCR6orUV7kmxFRmY`. The constant-product pool a coin trades in after it graduates.

The released IDL is [`escape_swap.json`](https://github.com/escapehub-ai/escapehub-docs/blob/main/solana/idl/escape_swap.json).

Each instruction is labeled with who can call it:

- **Public:** any wallet can call it.
- **Admin only:** reserved for EscapeHub's administration keys. The program refuses any other signer.
- **Program to program:** called only by another EscapeHub program through CPI, never directly.

## Instructions

Each instruction's table lists its accounts in order. **Flags** says whether an account is writable and whether it must sign. A dash (—) means the account is read-only and needs no signature.

### `accept_admin`

**Admin only:** reserved for EscapeHub's administration keys. The program refuses any other signer.

Arguments: none.

| # | Account | Flags | Address or seeds |
|---|---|---|---|
| 0 | `authority` | Signer |  |
| 1 | `global_config` | Writable | PDA `["swap_config"]` |
| 2 | `event_authority` | — | PDA `["__event_authority"]` |
| 3 | `program` | — |  |

### `initialize_canonical_pool`

**Program to program:** called only by another EscapeHub program through CPI, never directly.

Arguments: `init_base_amount: u64`, `init_quote_amount: u64`.

| # | Account | Flags | Address or seeds |
|---|---|---|---|
| 0 | `caller_authority` | Signer |  |
| 1 | `curve_vault` | Writable · Signer |  |
| 2 | `global_config` | — | PDA `["swap_config"]` |
| 3 | `authority` | — | PDA `["vault_and_lp_mint_auth_seed"]` |
| 4 | `pool_state` | Writable | PDA `["pool", global_config, base_mint]` |
| 5 | `base_mint` | — |  |
| 6 | `quote_mint` | — | Wrapped SOL mint (`So11111111111111111111111111111111111111112`) |
| 7 | `lp_mint` | Writable | PDA `["pool_lp_mint", pool_state]` |
| 8 | `caller_base_account` | Writable |  |
| 9 | `caller_lp_token` | Writable | PDA `[caller_authority, lp_token_program, lp_mint]` under Associated Token program (`ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL`) |
| 10 | `base_vault` | Writable | PDA `["pool_vault", pool_state, base_mint]` |
| 11 | `quote_vault` | Writable | PDA `["pool_vault", pool_state, quote_mint]` |
| 12 | `lp_token_program` | — | Token-2022 program (`TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb`) |
| 13 | `base_token_program` | — |  |
| 14 | `quote_token_program` | — |  |
| 15 | `associated_token_program` | — | Associated Token program (`ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL`) |
| 16 | `system_program` | — | System program (`11111111111111111111111111111111`) |

### `initialize_global_config`

**Admin only:** reserved for EscapeHub's administration keys. The program refuses any other signer.

Arguments: `params: InitializeGlobalConfigParams`.

| # | Account | Flags | Address or seeds |
|---|---|---|---|
| 0 | `deployer` | Writable · Signer |  |
| 1 | `global_config` | Writable | PDA `["swap_config"]` |
| 2 | `program` | — | EscapeSwap (`EscapeSwCMQocQoabyGaXDyN1BmhCR6orUV7kmxFRmY`) |
| 3 | `program_data` | — |  |
| 4 | `system_program` | — | System program (`11111111111111111111111111111111`) |
| 5 | `event_authority` | — | PDA `["__event_authority"]` |

### `propose_admin`

**Admin only:** reserved for EscapeHub's administration keys. The program refuses any other signer.

Arguments: `new_admin: pubkey`.

| # | Account | Flags | Address or seeds |
|---|---|---|---|
| 0 | `authority` | Signer |  |
| 1 | `global_config` | Writable | PDA `["swap_config"]` |
| 2 | `event_authority` | — | PDA `["__event_authority"]` |
| 3 | `program` | — |  |

### `swap_base_input`

**Public:** any wallet can call it.

Arguments: `amount_in: u64`, `minimum_amount_out: u64`.

| # | Account | Flags | Address or seeds |
|---|---|---|---|
| 0 | `payer` | Writable · Signer |  |
| 1 | `authority` | — | PDA `["vault_and_lp_mint_auth_seed"]` |
| 2 | `global_config` | — | PDA `["swap_config"]` |
| 3 | `curve_global_config` | — |  |
| 4 | `pool_state` | Writable |  |
| 5 | `input_token_account` | Writable |  |
| 6 | `output_token_account` | Writable |  |
| 7 | `input_vault` | Writable |  |
| 8 | `output_vault` | Writable |  |
| 9 | `input_token_program` | — |  |
| 10 | `output_token_program` | — |  |
| 11 | `input_token_mint` | — |  |
| 12 | `output_token_mint` | — |  |
| 13 | `base_mint` | — |  |
| 14 | `protocol_fee_destination_ata` | Writable |  |
| 15 | `fee_program` | — | Escape Fee (`EscapeFezQneK4bXRhcaBW19qQNj2xLJpaJX9pouM6C1`) |
| 16 | `fee_router_config` | — |  |
| 17 | `cpi_authority` | — | PDA `["cpi_authority"]` |
| 18 | `routing_config` | — |  |
| 19 | `creator_fee_destination` | Writable |  |
| 20 | `creator_fee_transient_wsol` | Writable |  |
| 21 | `system_program` | — | System program (`11111111111111111111111111111111`) |
| 22 | `fee_event_authority` | — |  |
| 23 | `event_authority` | — | PDA `["__event_authority"]` |
| 24 | `program` | — |  |

### `swap_base_output`

**Public:** any wallet can call it.

Arguments: `max_amount_in: u64`, `amount_out: u64`.

| # | Account | Flags | Address or seeds |
|---|---|---|---|
| 0 | `payer` | Writable · Signer |  |
| 1 | `authority` | — | PDA `["vault_and_lp_mint_auth_seed"]` |
| 2 | `global_config` | — | PDA `["swap_config"]` |
| 3 | `curve_global_config` | — |  |
| 4 | `pool_state` | Writable |  |
| 5 | `input_token_account` | Writable |  |
| 6 | `output_token_account` | Writable |  |
| 7 | `input_vault` | Writable |  |
| 8 | `output_vault` | Writable |  |
| 9 | `input_token_program` | — |  |
| 10 | `output_token_program` | — |  |
| 11 | `input_token_mint` | — |  |
| 12 | `output_token_mint` | — |  |
| 13 | `base_mint` | — |  |
| 14 | `protocol_fee_destination_ata` | Writable |  |
| 15 | `fee_program` | — | Escape Fee (`EscapeFezQneK4bXRhcaBW19qQNj2xLJpaJX9pouM6C1`) |
| 16 | `fee_router_config` | — |  |
| 17 | `cpi_authority` | — | PDA `["cpi_authority"]` |
| 18 | `routing_config` | — |  |
| 19 | `creator_fee_destination` | Writable |  |
| 20 | `creator_fee_transient_wsol` | Writable |  |
| 21 | `system_program` | — | System program (`11111111111111111111111111111111`) |
| 22 | `fee_event_authority` | — |  |
| 23 | `event_authority` | — | PDA `["__event_authority"]` |
| 24 | `program` | — |  |

### `update_fee_tiers`

**Admin only:** reserved for EscapeHub's administration keys. The program refuses any other signer.

Arguments: `fee_tiers: Vec<FeeTier>`.

| # | Account | Flags | Address or seeds |
|---|---|---|---|
| 0 | `authority` | Signer |  |
| 1 | `global_config` | Writable | PDA `["swap_config"]` |
| 2 | `event_authority` | — | PDA `["__event_authority"]` |
| 3 | `program` | — |  |

### `update_protocol_treasuries`

**Admin only:** reserved for EscapeHub's administration keys. The program refuses any other signer.

Arguments: `protocol_treasuries: Vec<pubkey>`.

| # | Account | Flags | Address or seeds |
|---|---|---|---|
| 0 | `authority` | Signer |  |
| 1 | `global_config` | Writable | PDA `["swap_config"]` |
| 2 | `event_authority` | — | PDA `["__event_authority"]` |
| 3 | `program` | — |  |

## Account types

### `GlobalConfig`

| Field | Type |
|---|---|
| `admin` | `pubkey` |
| `curve_global_config` | `pubkey` |
| `bump` | `u8` |
| `pending_admin` | `Option<pubkey>` |
| `fee_tiers` | `Vec<FeeTier>` |
| `protocol_treasuries` | `Vec<pubkey>` |

### `PoolState`

| Field | Type |
|---|---|
| `token_0_vault` | `pubkey` |
| `token_1_vault` | `pubkey` |
| `token_0_mint` | `pubkey` |
| `token_1_mint` | `pubkey` |
| `token_0_program` | `pubkey` |
| `token_1_program` | `pubkey` |
| `auth_bump` | `u8` |
| `mint_0_decimals` | `u8` |
| `mint_1_decimals` | `u8` |
| `last_tier_index` | `u8` |
| `canonical` | `bool` |

## Events

The program emits each event as a self-CPI event instruction whose only account is its event authority.

### `AdminProposedEvent`

| Field | Type |
|---|---|
| `admin` | `pubkey` |
| `proposed_admin` | `pubkey` |
| `timestamp` | `i64` |

### `AdminTransferredEvent`

| Field | Type |
|---|---|
| `previous_admin` | `pubkey` |
| `new_admin` | `pubkey` |
| `timestamp` | `i64` |

### `EscapeSwapSwapEvent`

| Field | Type |
|---|---|
| `pool` | `pubkey` |
| `swapper` | `pubkey` |
| `base_mint` | `pubkey` |
| `is_buy` | `bool` |
| `amount_in` | `u64` |
| `amount_out` | `u64` |
| `gross_quote` | `u64` |
| `protocol_fee` | `u64` |
| `creator_fee` | `u64` |
| `lp_fee` | `u64` |
| `tier_index` | `u8` |
| `market_cap_quote_units` | `u128` |
| `price_after_scaled_1e9` | `u128` |
| `protocol_treasury` | `pubkey` |
| `slot` | `u64` |
| `timestamp` | `i64` |

### `FeeTierTableUpdatedEvent`

| Field | Type |
|---|---|
| `admin` | `pubkey` |
| `fee_tiers` | `Vec<FeeTier>` |
| `timestamp` | `i64` |

### `GlobalConfigInitializedEvent`

| Field | Type |
|---|---|
| `admin` | `pubkey` |
| `curve_global_config` | `pubkey` |
| `fee_tiers` | `Vec<FeeTier>` |
| `protocol_treasuries` | `Vec<pubkey>` |
| `timestamp` | `i64` |

### `PoolTierTransitionedEvent`

| Field | Type |
|---|---|
| `pool` | `pubkey` |
| `old_tier_index` | `u8` |
| `new_tier_index` | `u8` |
| `old_creator_cbps` | `u32` |
| `new_creator_cbps` | `u32` |
| `old_protocol_cbps` | `u32` |
| `new_protocol_cbps` | `u32` |
| `old_lp_cbps` | `u32` |
| `new_lp_cbps` | `u32` |
| `market_cap_quote_units` | `u128` |
| `timestamp` | `i64` |

### `ProtocolTreasuriesUpdatedEvent`

| Field | Type |
|---|---|
| `admin` | `pubkey` |
| `protocol_treasuries` | `Vec<pubkey>` |
| `timestamp` | `i64` |

## Errors

| Code | Name | Message |
|---|---|---|
| 6000 | `EmptySupply` | Pool reserve is empty |
| 6001 | `ExceededSlippage` | Exceeds desired slippage limit |
| 6002 | `ZeroTradingTokens` | Swap results in zero trading tokens |
| 6003 | `InvalidVault` | Input and output vaults must be the pool's two vaults |
| 6004 | `InitLpAmountTooLess` | Initial LP amount is zero |
| 6005 | `MathOverflow` | Math overflow |
| 6006 | `EmptyFeeTiers` | Fee tier list must contain at least one tier |
| 6007 | `TooManyFeeTiers` | Fee tier list exceeds the program-allocated maximum |
| 6008 | `FeeTierFirstLowerNotZero` | First fee tier must start at market cap 0 |
| 6009 | `FeeTierLastUpperNotMax` | Last fee tier must extend to u64::MAX |
| 6010 | `FeeTierLowerNotBelowUpper` | Fee tier lower bound must be strictly less than its upper bound |
| 6011 | `FeeTierNotContiguous` | Fee tiers must be contiguous and sorted ascending |
| 6012 | `FeeTierCbpsSumExceedsCap` | Fee tier creator + protocol + lp exceeds the maximum |
| 6013 | `EmptyProtocolTreasuries` | Protocol treasury list must contain at least one entry |
| 6014 | `TooManyProtocolTreasuries` | Protocol treasury list exceeds the program-allocated maximum |
| 6015 | `DuplicateProtocolTreasury` | Protocol treasury list contains a duplicate entry |
| 6016 | `DefaultProtocolTreasury` | Protocol treasury list contains the default (all-zero) address |
| 6017 | `NotProgramUpgradeAuthority` | Signer is not the program upgrade authority or program is not upgradeable |
| 6018 | `CallerNotBondingCurvePda` | Caller authority is not the escape_curve bonding-curve PDA for the supplied base mint |
| 6019 | `CurveVaultPdaMismatch` | curve_vault is not the escape_curve ['curve-vault', base_mint] PDA |
| 6020 | `CurveVaultNotSystemOwned` | curve_vault must be owned by the System Program to be a valid rent payer |
| 6021 | `QuoteMintMismatch` | Quote mint must be wrapped SOL |
| 6022 | `BaseMintNotToken2022` | Base mint must be a Token-2022 mint |
| 6023 | `UnsupportedTokenExtension` | Base mint carries a Token-2022 extension outside the metadata-only allowlist |
| 6024 | `MissingMetadataPointer` | Base mint is missing the required Token-2022 MetadataPointer extension |
| 6025 | `MissingTokenMetadata` | Base mint is missing the required Token-2022 TokenMetadata extension |
| 6026 | `MetadataPointerNotSelfPointing` | Base mint MetadataPointer must self-point to the mint |
| 6027 | `BaseMintAuthorityNotRevoked` | Base mint still has a mint, freeze, metadata-pointer or metadata-update authority |
| 6028 | `BaseMintProgramMismatch` | Base mint's owning program does not match the threaded base_token_program |
| 6029 | `QuoteMintProgramMismatch` | Quote mint's owning program does not match the threaded quote_token_program |
| 6030 | `InitialReservesZero` | Initial pool reserves must be non-zero on both sides |
| 6031 | `LpSupplyNonZero` | LP mint supply is non-zero after the atomic graduation burn |
| 6032 | `LpMintAuthorityNotClosed` | LP mint authority was not closed to None after the atomic graduation burn |
| 6033 | `LpFreezeAuthorityNotClosed` | LP freeze authority was not closed to None after the atomic graduation burn |
| 6034 | `GloballyPaused` | EscapeHub Solana trading is globally paused |
| 6035 | `CurveGlobalConfigMismatch` | curve_global_config is not escape_curve's GlobalConfig PDA |
| 6036 | `InvalidCurveGlobalConfig` | curve_global_config data is not a valid escape_curve GlobalConfig |
| 6037 | `PoolNotCanonical` | Pool was not created via initialize_canonical_pool |
| 6038 | `InvalidBaseMint` | Base mint must be the non-quote side of the canonical pool |
| 6039 | `EmptyPoolReserves` | Pool reserves are empty; tier resolution requires both sides non-zero |
| 6040 | `EmptyBaseMintSupply` | Base mint supply is zero; tier resolution requires a non-zero supply |
| 6041 | `NoMatchingTier` | No fee tier matched the computed market cap (GlobalConfig invariant violated) |
| 6042 | `InputTokenProgramMismatch` | input_token_mint / input_token_account / input_vault owner does not match the threaded input_token_program |
| 6043 | `OutputTokenProgramMismatch` | output_token_mint / output_token_account / output_vault owner does not match the threaded output_token_program |
| 6044 | `ProtocolFeeDestinationMintMismatch` | protocol_fee_destination_ata mint must be wrapped SOL |
| 6045 | `ProtocolTreasuryNotAllowlisted` | protocol_fee_destination_ata owner is not in GlobalConfig.protocol_treasuries allowlist |
| 6046 | `ProtocolFeeDestinationTokenProgramMismatch` | protocol_fee_destination_ata owning program does not match the direction-resolved quote_token_program |
| 6047 | `UnexpectedCurveResultFee` | Curve result fee field non-zero where EscapeSwap requires zero (fund_fee always 0; creator_fee 0 on sells where it is computed off-curve) |
| 6053 | `NotAdmin` | Signer is not the GlobalConfig admin |
| 6054 | `NoPendingAdmin` | No admin transfer is pending |
| 6055 | `NotPendingAdmin` | Signer is not the pending GlobalConfig admin |
| 6056 | `AccountSizeMismatch` | Account data is not the exact size of its account type |
| 6057 | `TraderMustBeWritableSigner` | The trader named after the swap's accounts must be a writable signer of the transaction |
| 6058 | `TraderNeedsInstructionsSysvar` | A named trader must be followed by the instructions sysvar |
| 6059 | `TraderMustSignTheTransaction` | The named trader must sign the transaction itself: the executing top-level instruction must list it as a signer |
| 6060 | `CreatorFeeTransientNotProgramCreated` | creator_fee_transient_wsol must be the trader's program-created account ['creator_fee_transient', trader] |
