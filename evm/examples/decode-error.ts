// Names the custom error behind a reverted call's data, with every EscapeHub
// ABI: Slippage(received, minimum), Expired(), NotWhitelisted(), … It reads
// nothing from the chain, but like every script here it needs NETWORK. The
// scripts that build a transaction already name the errors of their own calls
// this way (explain in escapehub.ts).
// Usage: NETWORK="base" DATA="0x…revert data" npx tsx decode-error.ts
import { type Hex } from "viem";
import { decodeRevert, env } from "./escapehub.ts";

// #region key
const data = env("DATA") as Hex;
console.log(decodeRevert(data) ?? `no EscapeHub error has the selector ${data.slice(0, 10)}`);
// #endregion key
