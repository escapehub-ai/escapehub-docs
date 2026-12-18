// Shared helpers of the quickstart examples check-chain.ts, read-token.ts and
// recent-transfers.ts: the two EscapeHub networks, one JSON-RPC call, and the
// standard ERC-20 reads every EscapeHub coin answers. These examples only
// read: none of them signs or sends a transaction.

export const networks = {
  base: {
    name: "Base",
    chainId: 8453n,
    // Base's own public endpoint (mainnet.base.org) refuses eth_getLogs, so
    // the examples default to PublicNode's free endpoint.
    rpcUrl: "https://base-rpc.publicnode.com",
    explorer: "https://basescan.org",
    // The widest eth_getLogs range that endpoint accepts.
    logWindow: 50_000n,
  },
  robinhood: {
    name: "Robinhood Chain",
    chainId: 4663n,
    rpcUrl: "https://rpc.mainnet.chain.robinhood.com",
    explorer: "https://robinhoodchain.blockscout.com",
    logWindow: 1_000_000n,
  },
} as const;

export type NetworkKey = keyof typeof networks;

export function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`set ${name}`);
  return value;
}

// An address from the environment, refused unless it is 20 bytes of hex.
export function address(name: string): string {
  const value = env(name);
  if (!/^0x[0-9a-fA-F]{40}$/.test(value)) {
    throw new Error(`${name} must be a 0x address of 40 hex digits, not ${JSON.stringify(value)}`);
  }
  return value.toLowerCase();
}

// The network is never assumed: without NETWORK set to base or robinhood the
// script stops here, before it calls any endpoint.
const named = process.env.NETWORK;
if (named === undefined || !Object.hasOwn(networks, named)) {
  throw new Error(`set NETWORK to base or robinhood (it is ${named === undefined ? "not set" : JSON.stringify(named)})`);
}
export const network = networks[named as NetworkKey];
const rpcUrl = process.env.RPC_URL ?? network.rpcUrl;

let nextId = 1;
export async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const response = await fetch(rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: nextId++, method, params }),
  });
  if (!response.ok) throw new Error(`${method}: HTTP ${response.status}`);
  const body = (await response.json()) as { result?: T; error?: { message: string } };
  if (body.error) throw new Error(`${method}: ${body.error.message}`);
  return body.result as T;
}

// Refuses to go on unless the endpoint serves the network asked for.
export async function checkChain(): Promise<bigint> {
  const chainId = BigInt(await rpc<string>("eth_chainId", []));
  if (chainId !== network.chainId) {
    throw new Error(`${rpcUrl} serves chain ${chainId}, not ${network.name} (${network.chainId})`);
  }
  return BigInt(await rpc<string>("eth_blockNumber", []));
}

// ---- ERC-20 reads (standard selectors only) ----

const selectors = {
  name: "0x06fdde03", // name()
  symbol: "0x95d89b41", // symbol()
  decimals: "0x313ce567", // decimals()
  totalSupply: "0x18160ddd", // totalSupply()
  balanceOf: "0x70a08231", // balanceOf(address)
};

// keccak256("Transfer(address,address,uint256)")
export const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

const word = (addr: string) => addr.slice(2).toLowerCase().padStart(64, "0");

async function call(to: string, data: string): Promise<string> {
  return rpc<string>("eth_call", [{ to, data }, "latest"]);
}

function decodeString(hex: string): string {
  const bytes = Buffer.from(hex.slice(2), "hex");
  const offset = Number(BigInt("0x" + bytes.subarray(0, 32).toString("hex")));
  const length = Number(BigInt("0x" + bytes.subarray(offset, offset + 32).toString("hex")));
  return bytes.subarray(offset + 32, offset + 32 + length).toString("utf8");
}

export async function readToken(token: string) {
  const code = await rpc<string>("eth_getCode", [token, "latest"]);
  if (code === "0x") throw new Error(`${token} has no contract on ${network.name}`);
  const [name, symbol, decimals, totalSupply] = await Promise.all([
    call(token, selectors.name).then(decodeString),
    call(token, selectors.symbol).then(decodeString),
    call(token, selectors.decimals).then((h) => Number(BigInt(h))),
    call(token, selectors.totalSupply).then((h) => BigInt(h)),
  ]);
  return { name, symbol, decimals, totalSupply };
}

export async function balanceOf(token: string, wallet: string): Promise<bigint> {
  return BigInt(await call(token, selectors.balanceOf + word(wallet)));
}

// A token amount in whole units, exactly: 1500000000000000000 with 18
// decimals is "1.5".
export function formatUnits(value: bigint, decimals: number): string {
  const scale = 10n ** BigInt(decimals);
  const whole = value / scale;
  const fraction = (value % scale).toString().padStart(decimals, "0").replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : `${whole}`;
}

export const topicAddress = (topic: string) => "0x" + topic.slice(26);
