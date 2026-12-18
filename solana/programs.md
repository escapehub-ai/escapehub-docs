---
title: "Programs and addresses"
description: "The EscapeHub Solana program ids, the networks they run on, and every address the programs derive."
---

EscapeHub runs three programs on Solana. They have the same program ids on every network listed here. Copy an address with the button on its block.

## Programs

### Escape Curve

The bonding curve every coin launches and trades on until it graduates.

```text EscapeCurve
EscapeCu75SSPg24kyh7R6NvwgMUT8QEpCLY6kKHYCeD
```

[View on Solscan](https://solscan.io/account/EscapeCu75SSPg24kyh7R6NvwgMUT8QEpCLY6kKHYCeD) · [Reference](./reference/escape-curve.md)

### Escape Fee

Routes each trade's creator fee: Cashback to the trader, or Sharing to the coin's fee vault.

```text EscapeFee
EscapeFezQneK4bXRhcaBW19qQNj2xLJpaJX9pouM6C1
```

[View on Solscan](https://solscan.io/account/EscapeFezQneK4bXRhcaBW19qQNj2xLJpaJX9pouM6C1) · [Reference](./reference/escape-fee.md)

### EscapeSwap

The constant-product pool a coin trades in after it graduates.

```text EscapeSwap
EscapeSwCMQocQoabyGaXDyN1BmhCR6orUV7kmxFRmY
```

[View on Solscan](https://solscan.io/account/EscapeSwCMQocQoabyGaXDyN1BmhCR6orUV7kmxFRmY) · [Reference](./reference/escapeswap.md)

## Networks

<Tabs>
<Tab title="Mainnet">

Solana.

| | |
|---|---|
| Genesis hash | `5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d` |
| Wrapped SOL mint | `So11111111111111111111111111111111111111112` |
| Explorer | [Solscan](https://solscan.io) |

Address lookup table:

```text AddressLookupTable
3sqrQx3caP8BkDFM48jWUjRdi2WawaGU3xtcntG8fcUe
```

</Tab>
<Tab title="Devnet">

Solana Devnet.

| | |
|---|---|
| Genesis hash | `EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG` |
| Wrapped SOL mint | `So11111111111111111111111111111111111111112` |
| Explorer | [Solscan](https://solscan.io?cluster=devnet) |

Address lookup table:

```text AddressLookupTable
2Em9espWFNoN5bLfvaSE8qGiasSVSjRoc18vno8hrjRd
```

</Tab>
</Tabs>

The address lookup table is frozen and holds only fixed protocol addresses. A v0 transaction can load it to stay under the size limit; legacy and v1 transactions load no lookup table.

## Fixed program accounts

Accounts derived from constant seeds alone: the same address for every coin and every user.

| Program | Seeds | Address | Instruction account names |
|---|---|---|---|
| Escape Curve | `["__event_authority"]` | `QnqUVe41R6t8bv2V1KvB7ZNyxCPkYkXJQHAFh5XiZSc` | `event_authority` |
| Escape Curve | `["cpi_authority"]` | `pTgaiTCHoBH8PzdXrQQtYBKBNp6gZh3npubyNnYEfug` | `cpi_authority` |
| Escape Curve | `["curve_config"]` | `7VkoPtC34k2f4WZHRVQUFMuCtybLe2VJAKSdQ3gJhmZq` | `global_config` |
| Escape Fee | `["__event_authority"]` | `BjGBdAJ6NhpTBcVLJJc3gykEVTbvYLwpyokh7gZnmLp8` | `event_authority` |
| Escape Fee | `["fee_router"]` | `2HEBTHGoYv3XvFXPz7JLYkaaibBpmDio3rky52M713Yk` | `fee_router_config` |
| EscapeSwap | `["__event_authority"]` | `9CuzxinYGRmYXVPKE9CxdfyaQ6U6ccoC1mvZ6zdKsUcc` | `event_authority` |
| EscapeSwap | `["cpi_authority"]` | `G6vBWYPjwNAKo8YwLezva82xTpZBaiAg4TRekr24KbVz` | `cpi_authority` |
| EscapeSwap | `["swap_config"]` | `J7QZwsuYnFnK6VA6rfDfJWHoXinRd7uqpeiPTCfAGjMD` | `escape_swap_global_config`, `global_config` |
| EscapeSwap | `["vault_and_lp_mint_auth_seed"]` | `9cnzBAq96784qsSJf2cMxy893cdhKqJfyhvfhMWVfDZf` | `authority` |

## Per-coin and per-user accounts

Program-derived addresses whose seeds include a coin's mint, a user or another account. Each account seed is that account's address. Derive them with `findProgramAddress(seeds, program)`.

| Program | Account | Seeds |
|---|---|---|
| Escape Curve | `bonding_curve` | `["bonding-curve", token_mint]` |
| Escape Curve | `curve_vault` | `["curve-vault", token_mint]` |
| Escape Curve | `token_mint` | `["mint", "v1", creator, nonce (argument)]` |
| Escape Curve | `whitelist` | `["whitelist", token_mint]` |
| Escape Fee | `fee_vault` | `["fee-vault", token_mint]` |
| Escape Fee | `routing_config` | `["routing_config", mint]` |
| Escape Fee | `user_cashback_accumulator` | `["user_cashback", user]` |
| EscapeSwap | `base_vault` | `["pool_vault", pool_state, base_mint]` |
| EscapeSwap | `lp_mint` | `["pool_lp_mint", pool_state]` |
| EscapeSwap | `pool_state` | `["pool", global_config, base_mint]` |
| EscapeSwap | `quote_vault` | `["pool_vault", pool_state, quote_mint]` |
| Associated Token program | `caller_lp_token` | `[caller_authority, lp_token_program, lp_mint]` |

Every pool swap also derives two addresses that the IDL lists without seeds. The [EscapeSwap pools](./escapeswap-pools.md#accounts-a-swap-needs) page lists them.
