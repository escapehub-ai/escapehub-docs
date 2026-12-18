// Step 1 of a staged launch: the creator signs the coin's details off chain,
// for free. Whoever makes the first purchase creates the coin (step 2,
// first-purchase.ts); the creator stays its creator. This sends nothing: it
// reads the factory, signs with PRIVATE_KEY and writes the signed launch to OUT.
// Usage: NETWORK="base" PRIVATE_KEY="0x…creator key" NAME="My Coin" SYMBOL="MYC" METADATA_URI="https://…/coin.json" OUT="launch.json" npx tsx sign-launch.ts
// Optional: FEE_ROUTING=cashback|sharing (default cashback).
import { writeFileSync } from "node:fs";
import { privateKeyToAccount } from "viem/accounts";
import { type Hex } from "viem";
import { abis, checkChain, client, contracts, env, feeRoutingFromEnv, findLaunchNonce, launchDomain, launchTypes } from "./escapehub.ts";

await checkChain();
const creator = privateKeyToAccount(env("PRIVATE_KEY") as Hex);

// #region key
// 1. The launch, with a nonce that gives the coin an address ending in E5C.
const launch = await findLaunchNonce({
  creator: creator.address,
  name: env("NAME"),
  symbol: env("SYMBOL"),
  metadataURI: env("METADATA_URI"),
  feeRouting: feeRoutingFromEnv(),
});
const { token, ...signed } = launch;

// 2. The creator's EIP-712 signature, in the factory's own domain.
const signature = await creator.signTypedData({
  domain: await launchDomain(),
  types: launchTypes,
  primaryType: "Launch",
  message: signed,
});

// 3. The factory computes the same address.
const computed = await client.readContract({ address: contracts.tokenFactory, abi: abis.tokenFactory, functionName: "computeStagedTokenAddress", args: [signed] });
if (computed !== token) throw new Error(`the factory computes ${String(computed)}, not ${token}`);
// #endregion key

writeFileSync(env("OUT"), JSON.stringify({ launch: signed, signature, token }, null, 2) + "\n");
console.log(`coin address: ${token} (not on chain until the first purchase)`);
console.log(`signed launch written to ${env("OUT")}`);
