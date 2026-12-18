// Shared code of the EVM integration examples (Base and Robinhood Chain):
// the contract addresses, the ABIs, one client, simulate-then-send, deadlines,
// quotes and the target-output search, the coin address search, and error
// decoding. A script that builds a transaction simulates it by default, and
// sends it only with SEND=1 and a PRIVATE_KEY, after the simulation succeeds.
// The read scripts, decode-error.ts and sign-launch.ts send nothing.
import {
  type Abi,
  type Address,
  type Hex,
  type TransactionReceipt,
  BaseError,
  ContractFunctionRevertedError,
  createPublicClient,
  createWalletClient,
  decodeErrorResult,
  decodeEventLog,
  defineChain,
  encodeAbiParameters,
  formatUnits,
  getAddress,
  getContractAddress,
  hashStruct,
  http,
  keccak256,
  parseAbi,
  parseAbiParameters,
  parseUnits,
  toHex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import tokenFactoryAbi from "../abi/v1/TokenFactory.json" with { type: "json" };
import marketAbi from "../abi/v1/BondingCurveMarket.json" with { type: "json" };
import tokenAbi from "../abi/v1/EscapeToken.json" with { type: "json" };
import routerAbi from "../abi/v1/EscapeSwapRouter.json" with { type: "json" };
import hookAbi from "../abi/v1/EscapeFeeHook.json" with { type: "json" };
import splitterAbi from "../abi/v1/FeeSplitter.json" with { type: "json" };
import cashbackAbi from "../abi/v1/Cashback.json" with { type: "json" };
import claimRouterAbi from "../abi/v1/ClaimRouter.json" with { type: "json" };
import quoterAbi from "../abi/v1/UniswapV4Quoter.json" with { type: "json" };

export const abis = {
  tokenFactory: tokenFactoryAbi as Abi,
  market: marketAbi as Abi,
  token: tokenAbi as Abi,
  router: routerAbi as Abi,
  hook: hookAbi as Abi,
  splitter: splitterAbi as Abi,
  cashback: cashbackAbi as Abi,
  claimRouter: claimRouterAbi as Abi,
  quoter: quoterAbi as Abi,
};

// ---- networks ----

export const networks = {
  base: {
    name: "Base",
    chainId: 8453,
    rpcUrl: "https://base-rpc.publicnode.com",
    explorer: "https://basescan.org",
    contracts: {
      tokenFactory: "0x99Feb0E3d5Ba40eB5DF8D914f5A06370CaE5CA6E",
      feeController: "0x883ed077708fff8E774421A75791F8068aE5CA6E",
      escapeFeeHook: "0x02B9F879b64958EAe4B4703668376F9eF42528CC",
      escapeSwapRouter: "0x8dA6CE1deb128C45DDEbc8Db91A7845fBaE5CA6E",
      cashback: "0x5c70f3Ed2992995AF4e1C5b4305a9f803aE5CA6E",
      claimRouter: "0xBC5fC5E8Df51B456e43907606Bb5771d7aE5CA6E",
      poolManager: "0x498581ff718922c3f8e6a244956af099b2652b2b",
      quoter: "0xE1A6C5803e3c44368b171BD680c7D32dfc92CA47",
      wrappedNative: "0x4200000000000000000000000000000000000006",
    },
  },
  robinhood: {
    name: "Robinhood Chain",
    chainId: 4663,
    rpcUrl: "https://rpc.mainnet.chain.robinhood.com",
    explorer: "https://robinhoodchain.blockscout.com",
    contracts: {
      tokenFactory: "0x99Feb0E3d5Ba40eB5DF8D914f5A06370CaE5CA6E",
      feeController: "0x883ed077708fff8E774421A75791F8068aE5CA6E",
      escapeFeeHook: "0x5F49F1E00F805A9038117D702a74EE3E0eA068cC",
      escapeSwapRouter: "0x8dA6CE1deb128C45DDEbc8Db91A7845fBaE5CA6E",
      cashback: "0x5c70f3Ed2992995AF4e1C5b4305a9f803aE5CA6E",
      claimRouter: "0xBC5fC5E8Df51B456e43907606Bb5771d7aE5CA6E",
      poolManager: "0x8366a39cc670b4001a1121b8f6a443a643e40951",
      quoter: "0x8dc178efb8111bb0973dd9d722ebeff267c98f94",
      wrappedNative: "0x0Bd7D308f8E1639FAb988df18A8011f41EAcAD73",
    },
  },
} as const;

export function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`set ${name}`);
  return value;
}

export function envAddress(name: string): Address {
  const value = env(name);
  if (!/^0x[0-9a-fA-F]{40}$/.test(value)) {
    throw new Error(`${name} must be a 0x address of 40 hex digits, not ${JSON.stringify(value)}`);
  }
  return getAddress(value);
}

export function envAddresses(name: string): Address[] {
  const value = process.env[name];
  if (!value) return [];
  return value.split(",").map((part, i) => {
    const a = part.trim();
    if (!/^0x[0-9a-fA-F]{40}$/.test(a)) throw new Error(`${name}: entry ${i + 1} is not a 0x address`);
    return getAddress(a);
  });
}

// An amount in whole units from the environment ("0.01" ETH, "1000" coins).
export function envAmount(name: string, decimals = 18): bigint | undefined {
  const value = process.env[name];
  return value === undefined || value === "" ? undefined : parseUnits(value, decimals);
}

// The network is never assumed: without NETWORK set to base or robinhood the
// script stops here, before it calls any endpoint.
const named = process.env.NETWORK;
if (named === undefined || !Object.hasOwn(networks, named)) {
  throw new Error(`set NETWORK to base or robinhood (it is ${named === undefined ? "not set" : JSON.stringify(named)})`);
}
export const network = networks[named as keyof typeof networks];
export const contracts = network.contracts;

const chain = defineChain({
  id: network.chainId,
  name: network.name,
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: [process.env.RPC_URL ?? network.rpcUrl] } },
});
export const client = createPublicClient({ chain, transport: http() });

// Who acts: the PRIVATE_KEY's account (needed to send), else WALLET (enough
// to simulate).
const signer = process.env.PRIVATE_KEY ? privateKeyToAccount(process.env.PRIVATE_KEY as Hex) : undefined;
export const sending = process.env.SEND === "1";
if (sending && !signer) throw new Error("SEND=1 needs PRIVATE_KEY");
export const actor = (): Address => signer?.address ?? envAddress("WALLET");
const wallet = signer ? createWalletClient({ account: signer, chain, transport: http() }) : undefined;

// Refuses to go on unless the endpoint serves the network asked for.
export async function checkChain(): Promise<void> {
  const id = await client.getChainId();
  if (id !== network.chainId) throw new Error(`the endpoint serves chain ${id}, not ${network.name} (${network.chainId})`);
}

// ---- simulate, then (with SEND=1) send ----

// stateOverride: storage to change for the simulation only (an eth_call state
// override). Set it only on a call that is not sent.
type Call = { address: Address; abi: Abi; functionName: string; args?: readonly unknown[]; value?: bigint; gas?: bigint; stateOverride?: { address: Address; stateDiff: { slot: Hex; value: Hex }[] }[] };

export async function execute(label: string, call: Call): Promise<{ result: unknown; receipt?: TransactionReceipt }> {
  try {
    const { result, request } = await client.simulateContract({ ...call, account: signer ?? actor() });
    console.log(`${label}: simulation succeeded`);
    if (!sending || !wallet) {
      console.log("  (not sent: set SEND=1 and PRIVATE_KEY to send it)");
      return { result };
    }
    const hash = await wallet.writeContract(request as Parameters<typeof wallet.writeContract>[0]);
    const receipt = await client.waitForTransactionReceipt({ hash });
    if (receipt.status !== "success") throw new Error(`${label}: transaction ${hash} reverted`);
    console.log(`${label}: sent ${network.explorer}/tx/${hash}`);
    return { result, receipt };
  } catch (error) {
    throw new Error(`${label}: ${explain(error)}`);
  }
}

// The name and arguments of a custom error a call reverted with, read with
// every EscapeHub ABI.
export function explain(error: unknown): string {
  if (error instanceof BaseError) {
    const reverted = error.walk((e) => e instanceof ContractFunctionRevertedError);
    if (reverted instanceof ContractFunctionRevertedError) {
      const data = reverted.raw;
      if (data) {
        const decoded = decodeRevert(data);
        if (decoded) return decoded;
      }
      if (reverted.data?.errorName) return `${reverted.data.errorName}(${(reverted.data.args ?? []).join(", ")})`;
    }
    return error.shortMessage;
  }
  return String(error);
}

// Uniswap v4 wraps a hook's error in the PoolManager's WrappedError, and its
// Quoter wraps a failed quote in UnexpectedRevertBytes: the hook's own error
// (TradingPaused, ExactOutputNotSupported) is the data inside.
const uniswapWrappers = parseAbi([
  "error WrappedError(address target, bytes4 selector, bytes reason, bytes details)",
  "error UnexpectedRevertBytes(bytes revertData)",
]);

export function decodeRevert(data: Hex): string | undefined {
  for (const abi of Object.values(abis)) {
    try {
      const { errorName, args } = decodeErrorResult({ abi, data });
      return `${errorName}(${(args ?? []).map(String).join(", ")})`;
    } catch {
      // not this ABI's error
    }
  }
  try {
    const wrapper = decodeErrorResult({ abi: uniswapWrappers, data });
    return decodeRevert(wrapper.errorName === "WrappedError" ? wrapper.args[2] : wrapper.args[0]);
  } catch {
    return undefined;
  }
}

export async function deadline(seconds = 600n): Promise<bigint> {
  const block = await client.getBlock();
  return block.timestamp + seconds;
}

// minimum = quote less the slippage; the slippage pads the input instead when
// the output is the side you fixed.
export const slippageBps = BigInt(process.env.SLIPPAGE_BPS ?? "100");
export const lessSlippage = (amount: bigint) => (amount * (10_000n - slippageBps)) / 10_000n;
export const plusSlippage = (amount: bigint) => (amount * (10_000n + slippageBps) + 9_999n) / 10_000n;

export const fmt = (amount: bigint, decimals = 18) => formatUnits(amount, decimals);

// ---- reads ----

export type CurveState = {
  virtualNativeOffset: bigint;
  virtualTokenOffset: bigint;
  initialSellable: bigint;
  reservedForLP: bigint;
  realEthCollected: bigint;
  remainingSellable: bigint;
  bonded: boolean;
  token: Address;
  creator: Address;
  feeDestination: Address;
  feeRouting: number;
  lpPoolId: Hex;
};

export async function readCoin(token: Address) {
  const market = (await client.readContract({ address: contracts.tokenFactory, abi: abis.tokenFactory, functionName: "tokenToMarket", args: [token] })) as Address;
  if (market === "0x0000000000000000000000000000000000000000") throw new Error(`${token} is not an EscapeHub coin on ${network.name}`);
  const state = (await client.readContract({ address: market, abi: abis.market, functionName: "getCurveState" })) as CurveState;
  return { market, state };
}

export async function tokenBalance(token: Address, owner: Address): Promise<bigint> {
  return (await client.readContract({ address: token, abi: abis.token, functionName: "balanceOf", args: [owner] })) as bigint;
}

// ---- the pool a coin trades in once it graduates ----

export type PoolKey = { currency0: Address; currency1: Address; fee: number; tickSpacing: number; hooks: Address };

const DYNAMIC_FEE_FLAG = 0x800000;
const TICK_SPACING = 60;
const poolKeyType = parseAbiParameters("(address currency0, address currency1, uint24 fee, int24 tickSpacing, address hooks)");

// The pool key every graduated coin's pool carries: the wrapped native token
// and the coin, sorted, the dynamic-fee flag, tick spacing 60 and the
// EscapeHub fee hook. It must hash to the pool id the market recorded.
export function poolKey(token: Address, recordedPoolId?: Hex): PoolKey {
  const [currency0, currency1] = BigInt(token) < BigInt(contracts.wrappedNative)
    ? [token, getAddress(contracts.wrappedNative)]
    : [getAddress(contracts.wrappedNative), token];
  const key = { currency0, currency1, fee: DYNAMIC_FEE_FLAG, tickSpacing: TICK_SPACING, hooks: getAddress(contracts.escapeFeeHook) };
  if (recordedPoolId) {
    const id = keccak256(encodeAbiParameters(poolKeyType, [key]));
    if (id !== recordedPoolId) throw new Error(`pool key of ${token} hashes to ${id}, not the market's ${recordedPoolId}`);
  }
  return key;
}

// A swap's direction: zeroForOne is true when currency0 goes in. Buying the
// coin puts wrapped ETH in; selling it puts the coin in.
export const zeroForOneToBuy = (key: PoolKey, token: Address) => key.currency1 === token;

export async function quotePool(key: PoolKey, zeroForOne: boolean, amountIn: bigint): Promise<bigint> {
  try {
    const { result } = await client.simulateContract({
      address: contracts.quoter,
      abi: abis.quoter,
      functionName: "quoteExactInputSingle",
      args: [{ poolKey: key, zeroForOne, exactAmount: amountIn, hookData: "0x" }],
    });
    return (result as readonly [bigint, bigint])[0];
  } catch (error) {
    throw new Error(`quote: ${explain(error)}`);
  }
}

// The smallest input whose quote reaches the target: doubling to bracket it,
// then bisection.
export async function smallestInputFor(target: bigint, quote: (input: bigint) => Promise<bigint>, start = 1n): Promise<bigint> {
  let high = start > 0n ? start : 1n;
  for (let i = 0; (await quote(high)) < target; i++) {
    if (i === 96) throw new Error("the target cannot be reached");
    high *= 2n;
  }
  let low = high / 2n;
  while (low + 1n < high) {
    const mid = (low + high) / 2n;
    if ((await quote(mid)) >= target) high = mid;
    else low = mid;
  }
  return high;
}

// ---- coin addresses: every EscapeHub coin's address ends in E5C ----

const endsInE5C = (a: Address) => getAddress(a).endsWith("E5C");

// A creator-signed coin's address is CREATE2 from the factory with salt
// keccak256(abi.encode(creator, nonce)): try nonces until it ends in E5C and
// no coin is there yet (the same creator, name and symbol give the same
// addresses).
export async function findCreatorNonce(creator: Address, name: string, symbol: string): Promise<{ nonce: Hex; token: Address }> {
  const bytecodeHash = (await client.readContract({ address: contracts.tokenFactory, abi: abis.tokenFactory, functionName: "tokenInitCodeHash", args: [name, symbol] })) as Hex;
  const saltOf = (nonce: Hex) => keccak256(encodeAbiParameters(parseAbiParameters("address, bytes32"), [creator, nonce]));
  for (let i = 0n; ; i++) {
    const nonce = toHex(i, { size: 32 });
    const token = getContractAddress({ opcode: "CREATE2", from: contracts.tokenFactory, salt: saltOf(nonce), bytecodeHash });
    if (endsInE5C(token) && !(await client.getCode({ address: token }))) return { nonce, token };
  }
}

// A staged launch: the creator's EIP-712 signature over this struct; the
// struct hash is also the coin's CREATE2 salt.
export type Launch = { creator: Address; name: string; symbol: string; metadataURI: string; feeRouting: number; nonce: Hex };
export const launchTypes = {
  Launch: [
    { name: "creator", type: "address" },
    { name: "name", type: "string" },
    { name: "symbol", type: "string" },
    { name: "metadataURI", type: "string" },
    { name: "feeRouting", type: "uint8" },
    { name: "nonce", type: "bytes32" },
  ],
} as const;

export async function findLaunchNonce(launch: Omit<Launch, "nonce">): Promise<Launch & { token: Address }> {
  const bytecodeHash = (await client.readContract({ address: contracts.tokenFactory, abi: abis.tokenFactory, functionName: "tokenInitCodeHash", args: [launch.name, launch.symbol] })) as Hex;
  for (let i = 0n; ; i++) {
    const full = { ...launch, nonce: toHex(i, { size: 32 }) };
    const salt = hashStruct({ data: full, primaryType: "Launch", types: launchTypes });
    const token = getContractAddress({ opcode: "CREATE2", from: contracts.tokenFactory, salt, bytecodeHash });
    if (endsInE5C(token)) return { ...full, token };
  }
}

export async function launchDomain() {
  const [, name, version, chainId, verifyingContract] = (await client.readContract({
    address: contracts.tokenFactory,
    abi: abis.tokenFactory,
    functionName: "eip712Domain",
  })) as readonly [Hex, string, string, bigint, Address, Hex, readonly bigint[]];
  return { name, version, chainId, verifyingContract };
}

export const FEE_ROUTING = { cashback: 0, sharing: 1 } as const;

export function feeRoutingFromEnv(): number {
  const routing = (process.env.FEE_ROUTING ?? "cashback") as keyof typeof FEE_ROUTING;
  if (!(routing in FEE_ROUTING)) throw new Error("FEE_ROUTING must be cashback or sharing");
  return FEE_ROUTING[routing];
}

// ---- events ----

export function eventsOf(receipt: TransactionReceipt) {
  const out: { address: Address; eventName: string; args: Record<string, unknown> }[] = [];
  for (const log of receipt.logs) {
    for (const abi of Object.values(abis)) {
      try {
        const decoded = decodeEventLog({ abi, data: log.data, topics: log.topics });
        out.push({ address: log.address, eventName: decoded.eventName ?? "", args: decoded.args as unknown as Record<string, unknown> });
        break;
      } catch {
        // not this ABI's event
      }
    }
  }
  return out;
}
