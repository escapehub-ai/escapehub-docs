// Checks that the endpoint serves the network you chose, and prints its
// newest block.
// Usage: NETWORK="base" npx tsx check-chain.ts
import { checkChain, network } from "./evm.ts";

// #region key
const block = await checkChain();
console.log(`network:       ${network.name} (chain id ${network.chainId})`);
console.log(`latest block:  ${block}`);
// #endregion key
