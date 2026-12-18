// Creates a coin, signed by its creator: with an optional first buy, and an
// optional buy whitelist.
// Usage: NETWORK="base" NAME="My Coin" SYMBOL="MYC" METADATA_URI="https://…/coin.json" WALLET="0x…" npx tsx create-coin.ts
// Optional: FEE_ROUTING=cashback|sharing (default cashback), BUY_ETH="0.01"
// (the creator's first buy), WHITELIST="0x…,0x…" (only these wallets may buy
// until the creator opens trading; the creator always may).
import { abis, actor, checkChain, client, contracts, env, envAddresses, envAmount, eventsOf, execute, feeRoutingFromEnv, findCreatorNonce, fmt, lessSlippage, network } from "./escapehub.ts";

await checkChain();
const name = env("NAME");
const symbol = env("SYMBOL");
const metadataURI = env("METADATA_URI");
const feeRouting = feeRoutingFromEnv();
const buyEth = envAmount("BUY_ETH");
const whitelist = envAddresses("WHITELIST");
const creator = actor();

// #region key
// 1. Find a nonce that gives the coin an address ending in E5C.
const { nonce, token } = await findCreatorNonce(creator, name, symbol);

// 2. Quote the first buy on the fresh curve, then allow the slippage.
const minTokensOut = buyEth
  ? lessSlippage((await client.readContract({ address: contracts.tokenFactory, abi: abis.tokenFactory, functionName: "quoteInitialBuy", args: [buyEth] })) as bigint)
  : 0n;

// 3. Create: four entry points, by first buy and whitelist.
const call = buyEth
  ? whitelist.length > 0
    ? { functionName: "createTokenAndBuyWithWhitelist", args: [name, symbol, metadataURI, buyEth, minTokensOut, feeRouting, whitelist, nonce], value: buyEth }
    : { functionName: "createTokenAndBuy", args: [name, symbol, metadataURI, buyEth, minTokensOut, feeRouting, nonce], value: buyEth }
  : whitelist.length > 0
    ? { functionName: "createTokenWithWhitelist", args: [name, symbol, metadataURI, feeRouting, whitelist, nonce] }
    : { functionName: "createToken", args: [name, symbol, metadataURI, feeRouting, nonce] };
const { receipt } = await execute(call.functionName, { address: contracts.tokenFactory, abi: abis.tokenFactory, ...call });
// #endregion key

console.log(`coin address:   ${token}`);
if (buyEth) console.log(`first buy:      ${fmt(buyEth)} ETH for at least ${fmt(minTokensOut)} ${symbol}`);
if (receipt) {
  for (const e of eventsOf(receipt)) {
    if (e.eventName === "TokenCreated") console.log(`market:         ${String(e.args.market)}`);
    if (e.eventName === "TokenFeeRouting") console.log(`fee routing:    ${e.args.routing === 0 ? "Cashback" : "Sharing"} to ${String(e.args.feeDestination)}`);
  }
  console.log(`explorer:       ${network.explorer}/token/${token}`);
}
