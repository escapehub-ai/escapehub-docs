---
title: "EVM quickstart"
sidebarTitle: "Quickstart"
description: "Set up the EVM examples, check your network, and read a coin's supply, a wallet's balance and the coin's recent transfers."
---

EscapeHub's EVM coins live on two mainnet networks, Base and Robinhood Chain, and both use
ETH. This quickstart sets up the examples and reads a real coin with plain JSON-RPC calls. It
needs no wallet and no key, and nothing is sent.

<Info>
You need Node.js 22 or later and npm. The Go version of the coin read needs Go 1.22 or later
and nothing else.
</Info>

## The examples

The examples are in
[`evm/examples`](https://github.com/escapehub-ai/escapehub-docs/tree/main/evm/examples) of
this documentation's repository. They come in two sets:

- **The quickstart** on this page: `evm.ts` and three scripts that need no library, only
  `fetch` and standard JSON-RPC and ERC-20 calls, and `read-token.go`, the same coin read with
  the Go standard library. Both versions of the coin read print the same lines.
- **The integration kit**: scripts that read and create coins, trade, graduate and claim, built
  on [viem](https://viem.sh) and the [ABI files](./abi.md). See
  [The integration kit](#the-integration-kit) below.

<Steps>
<Step title="Get the project">

```bash
git clone "https://github.com/escapehub-ai/escapehub-docs"
cd "escapehub-docs/evm/examples"
```

</Step>
<Step title="Install">

```bash
npm install
```

</Step>
<Step title="Choose a network">

Every script needs `NETWORK`: `base` for Base or `robinhood` for Robinhood Chain. There is no
default. With `NETWORK` unset or set to anything else, a script stops with an error before it
calls any endpoint, so it never reads, simulates or sends on a network you did not name.

Each command in these guides names its network at the start, as `NETWORK="base"`. On
Robinhood Chain, write `NETWORK="robinhood"` in its place.

<Tabs>
<Tab title="Base">

Name it with `NETWORK="base"`. The examples use PublicNode's free Base endpoint, because Base's
own public endpoint refuses `eth_getLogs`.

</Tab>
<Tab title="Robinhood Chain">

Name it with `NETWORK="robinhood"`. The examples use Robinhood Chain's public endpoint,
`rpc.mainnet.chain.robinhood.com`.

</Tab>
</Tabs>

To use your own endpoint instead, set `RPC_URL` as well:

```bash
export RPC_URL="https://your-endpoint.example"
```

Replace `https://your-endpoint.example` with your endpoint's URL for the network you chose.

</Step>
<Step title="Check the chain">

```bash
NETWORK="base" npx tsx check-chain.ts
NETWORK="robinhood" npx tsx check-chain.ts
```

```ts examples/check-chain.ts
// Checks that the endpoint serves the network you chose, and prints its
// newest block.
// Usage: NETWORK="base" npx tsx check-chain.ts
import { checkChain, network } from "./evm.ts";

// #region key
const block = await checkChain();
console.log(`network:       ${network.name} (chain id ${network.chainId})`);
console.log(`latest block:  ${block}`);
// #endregion key
```

On Base it prints:

```text
network:       Base (chain id 8453)
latest block:  71144573
```

Every script that reads the chain runs this check first, and stops if the endpoint serves a
chain other than the network you chose.

</Step>
</Steps>

## Read a coin

`read-token.ts` reads a coin's name, symbol, decimals and supply, and one wallet's balance of
it. The commands below use a sample coin on each network; any EscapeHub coin works.

<Tabs>
<Tab title="Base">

```bash
NETWORK="base" TOKEN="0xA0CD8bfa2c331be9AbA14C1D0c0BdA85D8703E5C" WALLET="0xYourWalletAddress" npx tsx read-token.ts
```

For a wallet that holds the sample coin, FOMO Sapiens, it prints:

```text
coin:          FOMO Sapiens (FOMO) on Base
total supply:  1000000000 FOMO
wallet holds:  998826475.293729348588432598 FOMO
explorer:      https://basescan.org/token/0xa0cd8bfa2c331be9aba14c1d0c0bda85d8703e5c
```

</Tab>
<Tab title="Robinhood Chain">

```bash
NETWORK="robinhood" TOKEN="0x395CBa649029c56C07f697b04203f0B46e699E5C" WALLET="0xYourWalletAddress" npx tsx read-token.ts
```

For a wallet that holds the sample coin, Escaped, it prints:

```text
coin:          Escaped (ESCAPED) on Robinhood Chain
total supply:  1000000000 ESCAPED
wallet holds:  993657252.806644881250488416 ESCAPED
explorer:      https://robinhoodchain.blockscout.com/token/0x395cba649029c56c07f697b04203f0b46e699e5c
```

</Tab>
</Tabs>

Replace `0xYourWalletAddress` with the wallet whose balance you want. `TOKEN` is the coin's
address; to read another coin, use its address instead.

The key lines, in TypeScript and in Go:

<CodeGroup>

```ts title="TypeScript" examples/read-token.ts#key
const { name, symbol, decimals, totalSupply } = await readToken(token);
const balance = await balanceOf(token, wallet);

console.log(`coin:          ${name} (${symbol}) on ${network.name}`);
console.log(`total supply:  ${formatUnits(totalSupply, decimals)} ${symbol}`);
console.log(`wallet holds:  ${formatUnits(balance, decimals)} ${symbol}`);
```

```go title="Go" examples/read-token.go#key
	name, err := c.erc20String(token, "0x06fdde03") // name()
	if err != nil {
		return err
	}
	symbol, err := c.erc20String(token, "0x95d89b41") // symbol()
	if err != nil {
		return err
	}
	decimals, err := c.erc20Uint(token, "0x313ce567") // decimals()
	if err != nil {
		return err
	}
	supply, err := c.erc20Uint(token, "0x18160ddd") // totalSupply()
	if err != nil {
		return err
	}
	balance, err := c.erc20Uint(token, "0x70a08231"+word(wallet)) // balanceOf(address)
	if err != nil {
		return err
	}

	fmt.Printf("coin:          %s (%s) on %s\n", name, symbol, net.name)
	fmt.Printf("total supply:  %s %s\n", formatUnits(supply, decimals), symbol)
	fmt.Printf("wallet holds:  %s %s\n", formatUnits(balance, decimals), symbol)
```

</CodeGroup>

The Go version takes the same variables:

```bash
NETWORK="base" TOKEN="0xA0CD8bfa2c331be9AbA14C1D0c0BdA85D8703E5C" WALLET="0xYourWalletAddress" go run read-token.go
```

Every EscapeHub coin has 18 decimals and a fixed supply of 1,000,000,000, and its address ends
in `E5C`.

## Recent transfers

`recent-transfers.ts` prints a coin's most recent `Transfer` events, newest first:

```bash
NETWORK="base" TOKEN="0xCoinAddress" npx tsx recent-transfers.ts
```

Replace `0xCoinAddress` with the coin's address. Three optional variables set where it looks:

| Variable | Meaning | Default |
|---|---|---|
| `BLOCKS` | How many blocks back to look | `1000000` |
| `TO_BLOCK` | The block to start looking back from | The newest block |
| `LIMIT` | How many transfers to print | `10` |

It asks the endpoint for the coin's `Transfer` logs in windows, from `TO_BLOCK` back, until it
has `LIMIT` transfers or has covered `BLOCKS` blocks:

```ts title="recent-transfers.ts (key lines)" examples/recent-transfers.ts#key
const oldest = start > lookback ? start - lookback : 0n;
for (let to = start; to >= oldest && found.length < limit; to -= network.logWindow) {
  const from = to - network.logWindow + 1n > oldest ? to - network.logWindow + 1n : oldest;
  const logs = await rpc<Log[]>("eth_getLogs", [{
    address: token,
    topics: [TRANSFER_TOPIC],
    fromBlock: "0x" + from.toString(16),
    toBlock: "0x" + to.toString(16),
  }]);
  found.push(...logs.reverse());
}
```

Each call covers 50,000 blocks on Base, the widest range PublicNode accepts in one
`eth_getLogs` call, and 1,000,000 blocks on Robinhood Chain. A wide range on Base therefore
takes many calls.

A coin with no transfers in the range prints a hint instead:

```text
no Transfer events of FOMO in blocks 70145015–71145015: raise BLOCKS, or set TO_BLOCK, to look further back
```

For a quiet coin, look further back with a larger `BLOCKS`, or start from an earlier block with
`TO_BLOCK`:

<Tabs>
<Tab title="Base">

```bash
NETWORK="base" TOKEN="0xA0CD8bfa2c331be9AbA14C1D0c0BdA85D8703E5C" TO_BLOCK="61300000" BLOCKS="300000" LIMIT="5" npx tsx recent-transfers.ts
```

```text
block 61277626  9390273.90448483064270863 FOMO
  from 0xef57471dea31833a24ec6fb6942a1ac37e04004e to 0xede9caceef22c37154dc324b14e44923cc8473e9
  https://basescan.org/tx/0xdbc92f808036985f142c043174ef31e791fccfe86fe1a63c15b60d54ad4bcee3
block 61033625  31393178.685633309836200734 FOMO
  from 0xc7d9a64c29c6e951c81ed75de90e07db82b5f715 to 0xede9caceef22c37154dc324b14e44923cc8473e9
  https://basescan.org/tx/0xd59a0a0febc8c0306cda86b34ade487c76c26f6d6776b88e0dfb6e962929fbb7
```

</Tab>
<Tab title="Robinhood Chain">

```bash
NETWORK="robinhood" TOKEN="0x395CBa649029c56C07f697b04203f0B46e699E5C" BLOCKS="25000000" LIMIT="5" npx tsx recent-transfers.ts
```

```text
block 119914062  345358.199948822448710857 ESCAPED
  from 0xcabf683b5fac20002306d85d2366dfad63c44433 to 0xede9caceef22c37154dc324b14e44923cc8473e9
  https://robinhoodchain.blockscout.com/tx/0x6e9e959555e8525371e1ca56d3272ce9627a555d8e93eb786248e9ef7ffcc9a5
block 119913670  345358.199948822448710857 ESCAPED
  from 0xede9caceef22c37154dc324b14e44923cc8473e9 to 0xcabf683b5fac20002306d85d2366dfad63c44433
  https://robinhoodchain.blockscout.com/tx/0xf345cb16b81eb97056726c0f4443d21bedf3766085110eb3dbb2744b9170401b
block 118932380  7766688.797368150562034513 ESCAPED
  from 0x82864134ff451561717474b6de72a2033a4dd5d1 to 0xede9caceef22c37154dc324b14e44923cc8473e9
  https://robinhoodchain.blockscout.com/tx/0xef31584155a984ca97b6dea326e7ea3d7ad0e614634c367fe3c44699e305e5d5
block 118358557  6416096.726174572514769985 ESCAPED
  from 0xbeb17e10c9e0bd58dd6e8645b09f595329589bab to 0xede9caceef22c37154dc324b14e44923cc8473e9
  https://robinhoodchain.blockscout.com/tx/0x9d67133f2a41bb10abc25ac2b9551537e472d334b52966128ba6852c134d8941
block 117740896  17597982.867586486919038861 ESCAPED
  from 0x32beffc2b30af59a647f8ebfd095288b352891a3 to 0xede9caceef22c37154dc324b14e44923cc8473e9
  https://robinhoodchain.blockscout.com/tx/0x6257dd4d193f31c819fc996ee4efe707ff53dcc816bf0c015ae56114060ba10a
```

</Tab>
</Tabs>

## The quickstart scripts

The shared helpers: the two networks, one JSON-RPC call, the chain check and the standard
ERC-20 reads.

```ts examples/evm.ts expandable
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
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/examples/evm.ts)

```ts examples/read-token.ts expandable
// Reads a coin's name, symbol, decimals and fixed supply, and one wallet's
// balance of it. Standard ERC-20 calls only.
// Usage: NETWORK="base" TOKEN="0x…" WALLET="0x…" npx tsx read-token.ts
import { address, balanceOf, checkChain, formatUnits, network, readToken } from "./evm.ts";

const token = address("TOKEN");
const wallet = address("WALLET");
await checkChain();

// #region key
const { name, symbol, decimals, totalSupply } = await readToken(token);
const balance = await balanceOf(token, wallet);

console.log(`coin:          ${name} (${symbol}) on ${network.name}`);
console.log(`total supply:  ${formatUnits(totalSupply, decimals)} ${symbol}`);
console.log(`wallet holds:  ${formatUnits(balance, decimals)} ${symbol}`);
// #endregion key
console.log(`explorer:      ${network.explorer}/token/${token}`);
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/examples/read-token.ts)

```go examples/read-token.go expandable
// Reads a coin's name, symbol, decimals and fixed supply, and one wallet's
// balance of it, with the Go standard library alone. Standard ERC-20 calls
// only; nothing is signed or sent.
// Usage: NETWORK="base" TOKEN="0x…" WALLET="0x…" go run read-token.go
package main

import (
	"bytes"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"math/big"
	"net/http"
	"os"
	"regexp"
	"strings"
)

type network struct {
	name     string
	chainID  int64
	rpcURL   string
	explorer string
}

var networks = map[string]network{
	// Base's own public endpoint refuses eth_getLogs, so the examples use
	// PublicNode's free endpoint for Base.
	"base":      {"Base", 8453, "https://base-rpc.publicnode.com", "https://basescan.org"},
	"robinhood": {"Robinhood Chain", 4663, "https://rpc.mainnet.chain.robinhood.com", "https://robinhoodchain.blockscout.com"},
}

var addressPattern = regexp.MustCompile(`^0x[0-9a-fA-F]{40}$`)

func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func run() error {
	// The network is never assumed: without NETWORK set to base or robinhood
	// the program stops here, before it calls any endpoint.
	key, set := os.LookupEnv("NETWORK")
	net, ok := networks[key]
	if !set {
		return fmt.Errorf("set NETWORK to base or robinhood (it is not set)")
	}
	if !ok {
		return fmt.Errorf("set NETWORK to base or robinhood (it is %q)", key)
	}
	rpcURL := net.rpcURL
	if v := os.Getenv("RPC_URL"); v != "" {
		rpcURL = v
	}
	token, err := address("TOKEN")
	if err != nil {
		return err
	}
	wallet, err := address("WALLET")
	if err != nil {
		return err
	}
	c := client{url: rpcURL}

	// Refuse to go on unless the endpoint serves the network asked for.
	var chainHex string
	if err := c.call("eth_chainId", []any{}, &chainHex); err != nil {
		return err
	}
	if chainID, _ := new(big.Int).SetString(strings.TrimPrefix(chainHex, "0x"), 16); chainID == nil || chainID.Int64() != net.chainID {
		return fmt.Errorf("%s serves chain %s, not %s (%d)", rpcURL, chainHex, net.name, net.chainID)
	}

	// #region key
	name, err := c.erc20String(token, "0x06fdde03") // name()
	if err != nil {
		return err
	}
	symbol, err := c.erc20String(token, "0x95d89b41") // symbol()
	if err != nil {
		return err
	}
	decimals, err := c.erc20Uint(token, "0x313ce567") // decimals()
	if err != nil {
		return err
	}
	supply, err := c.erc20Uint(token, "0x18160ddd") // totalSupply()
	if err != nil {
		return err
	}
	balance, err := c.erc20Uint(token, "0x70a08231"+word(wallet)) // balanceOf(address)
	if err != nil {
		return err
	}

	fmt.Printf("coin:          %s (%s) on %s\n", name, symbol, net.name)
	fmt.Printf("total supply:  %s %s\n", formatUnits(supply, decimals), symbol)
	fmt.Printf("wallet holds:  %s %s\n", formatUnits(balance, decimals), symbol)
	// #endregion key
	fmt.Printf("explorer:      %s/token/%s\n", net.explorer, token)
	return nil
}

func address(name string) (string, error) {
	v := os.Getenv(name)
	if !addressPattern.MatchString(v) {
		return "", fmt.Errorf("%s must be a 0x address of 40 hex digits, not %q", name, v)
	}
	return strings.ToLower(v), nil
}

func word(addr string) string {
	return fmt.Sprintf("%064s", strings.TrimPrefix(addr, "0x"))
}

type client struct {
	url    string
	nextID int
}

func (c *client) call(method string, params []any, out any) error {
	c.nextID++
	body, _ := json.Marshal(map[string]any{"jsonrpc": "2.0", "id": c.nextID, "method": method, "params": params})
	resp, err := http.Post(c.url, "application/json", bytes.NewReader(body))
	if err != nil {
		return fmt.Errorf("%s: %w", method, err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("%s: HTTP %d", method, resp.StatusCode)
	}
	var answer struct {
		Result json.RawMessage `json:"result"`
		Error  *struct {
			Message string `json:"message"`
		} `json:"error"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&answer); err != nil {
		return fmt.Errorf("%s: %w", method, err)
	}
	if answer.Error != nil {
		return fmt.Errorf("%s: %s", method, answer.Error.Message)
	}
	return json.Unmarshal(answer.Result, out)
}

func (c *client) ethCall(to, data string) ([]byte, error) {
	var result string
	call := map[string]string{"to": to, "data": data}
	if err := c.call("eth_call", []any{call, "latest"}, &result); err != nil {
		return nil, err
	}
	return hex.DecodeString(strings.TrimPrefix(result, "0x"))
}

func (c *client) erc20Uint(to, data string) (*big.Int, error) {
	b, err := c.ethCall(to, data)
	if err != nil {
		return nil, err
	}
	if len(b) != 32 {
		return nil, fmt.Errorf("%s answered %d bytes, not one uint256: is it a token?", to, len(b))
	}
	return new(big.Int).SetBytes(b), nil
}

func (c *client) erc20String(to, data string) (string, error) {
	b, err := c.ethCall(to, data)
	if err != nil {
		return "", err
	}
	if len(b) < 64 {
		return "", fmt.Errorf("%s answered %d bytes, not a string: is it a token?", to, len(b))
	}
	offset := new(big.Int).SetBytes(b[:32]).Uint64()
	if offset+32 > uint64(len(b)) {
		return "", fmt.Errorf("%s answered a malformed string", to)
	}
	length := new(big.Int).SetBytes(b[offset : offset+32]).Uint64()
	if offset+32+length > uint64(len(b)) {
		return "", fmt.Errorf("%s answered a malformed string", to)
	}
	return string(b[offset+32 : offset+32+length]), nil
}

// formatUnits writes a token amount in whole units, exactly.
func formatUnits(v, decimals *big.Int) string {
	scale := new(big.Int).Exp(big.NewInt(10), decimals, nil)
	whole, fraction := new(big.Int).QuoRem(v, scale, new(big.Int))
	if fraction.Sign() == 0 {
		return whole.String()
	}
	digits := fmt.Sprintf("%0*s", int(decimals.Int64()), fraction.String())
	return whole.String() + "." + strings.TrimRight(digits, "0")
}
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/examples/read-token.go)

```ts examples/recent-transfers.ts expandable
// Prints a coin's most recent Transfer events, newest first, by scanning back
// in windows the public endpoints accept.
// Usage: NETWORK="base" TOKEN="0x…" npx tsx recent-transfers.ts
// Optional: BLOCKS (how far back to look, default 1000000), TO_BLOCK (where
// to start looking back from, default the newest block), LIMIT (default 10).
import { TRANSFER_TOPIC, address, checkChain, formatUnits, network, readToken, rpc, topicAddress } from "./evm.ts";

const token = address("TOKEN");
const lookback = BigInt(process.env.BLOCKS ?? "1000000");
const limit = Number(process.env.LIMIT ?? "10");

type Log = { blockNumber: string; transactionHash: string; topics: string[]; data: string };

const latest = await checkChain();
const start = process.env.TO_BLOCK ? BigInt(process.env.TO_BLOCK) : latest;
const { symbol, decimals } = await readToken(token);
const found: Log[] = [];

// #region key
const oldest = start > lookback ? start - lookback : 0n;
for (let to = start; to >= oldest && found.length < limit; to -= network.logWindow) {
  const from = to - network.logWindow + 1n > oldest ? to - network.logWindow + 1n : oldest;
  const logs = await rpc<Log[]>("eth_getLogs", [{
    address: token,
    topics: [TRANSFER_TOPIC],
    fromBlock: "0x" + from.toString(16),
    toBlock: "0x" + to.toString(16),
  }]);
  found.push(...logs.reverse());
}
// #endregion key

if (found.length === 0) {
  console.log(`no Transfer events of ${symbol} in blocks ${oldest}–${start}: raise BLOCKS, or set TO_BLOCK, to look further back`);
}
for (const log of found.slice(0, limit)) {
  console.log(`block ${BigInt(log.blockNumber)}  ${formatUnits(BigInt(log.data), decimals)} ${symbol}`);
  console.log(`  from ${topicAddress(log.topics[1])} to ${topicAddress(log.topics[2])}`);
  console.log(`  ${network.explorer}/tx/${log.transactionHash}`);
}
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/examples/recent-transfers.ts)

`check-chain.ts` is shown whole in the step above;
[source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/examples/check-chain.ts).

## The integration kit

The rest of the scripts in the same folder read coins and their events, create coins, trade,
graduate coins and claim creator fees. They share `escapehub.ts`. Some only read, and
`sign-launch.ts` signs without sending: [What each script does](#what-each-script-does) lists
them. The scripts that build a transaction follow the same rules:

- **They simulate by default.** A script first runs each transaction it builds as an
  `eth_call`, from the account of `PRIVATE_KEY`, or from `WALLET` when no key is set. It sends
  the transaction only with `SEND=1` and `PRIVATE_KEY`, and only after the simulation
  succeeds. It then waits for the receipt and prints the explorer link.
- **They name the contract's error.** A refused call stops with the contract's custom error,
  for example `Error: buy: NotWhitelisted()`. A pool swap or quote refused by the hook is
  named too: Uniswap v4 delivers the hook's error wrapped, and the shared module unwraps it.
- **Amounts are in whole units**: `ETH_IN="0.01"` is 0.01 ETH, and `TOKENS_IN="1000000"` is one
  million coins.

| Variable | Meaning | Default |
|---|---|---|
| `NETWORK` | `base` or `robinhood` | None: required by every script |
| `RPC_URL` | Your own endpoint for that network | The public endpoint above |
| `WALLET` | The wallet a simulation runs as | None |
| `PRIVATE_KEY` | The key that signs; its account also runs the simulation | None |
| `SEND` | `1` to send the transaction once the simulation succeeds | Not set: simulate only |
| `SLIPPAGE_BPS` | The slippage tolerance, in basis points | `100` (1%) |

A simulation that passes prints:

```text
buy: simulation succeeded
  (not sent: set SEND=1 and PRIVATE_KEY to send it)
```

<Warning>
With `SEND=1`, a script that builds a transaction sends a real mainnet transaction from the
account of `PRIVATE_KEY` and spends real ETH.
</Warning>

### What each script does

| Scripts | What they do |
|---|---|
| `check-chain.ts`, `read-token.ts`, `read-token.go`, `recent-transfers.ts`, `read-coin.ts`, `read-events.ts`, `verify-abis.ts`, `decode-error.ts` | Read only: they build no transaction and need no key. `decode-error.ts` reads nothing from the chain either: it names the error in the revert data you pass in `DATA`. |
| `sign-launch.ts` | Signs off chain: the creator's EIP-712 signature over a staged launch, written to the file in `OUT`. It needs `PRIVATE_KEY` and an endpoint, because it reads the network's `TokenFactory` for the signing domain and the coin's address. It sends nothing. |
| `create-coin.ts`, `first-purchase.ts`, `curve-buy.ts`, `curve-sell.ts`, `graduate.ts`, `pool-buy.ts`, `pool-sell.ts`, `pool-swap.ts`, `claim-cashback.ts`, `claim-sharing.ts` | Build a transaction and simulate it with `eth_call`. With `SEND=1` and `PRIVATE_KEY` they then send it, only if the simulation succeeded. The two claim scripts build one only when there is something to claim, and `pool-swap.ts` builds an approval first when the router's allowance is short. |
| `whitelist.ts`, `sharing-admin.ts` | Without `ACTION`, read only. `whitelist.ts` with `ACTION="open"`, and `sharing-admin.ts` with `ACTION="set"`, `"transfer"` or `"freeze"`, build a transaction and handle it like the scripts in the row above. |

Every script but `decode-error.ts` checks the endpoint's chain id before it reads, simulates,
signs or sends anything.

### Try writes on a local fork

To send transactions without spending, run the scripts against a local fork of the network,
for example with anvil from [Foundry](https://getfoundry.sh):

<Tabs>
<Tab title="Base">

```bash
anvil --fork-url "https://base-rpc.publicnode.com"
```

</Tab>
<Tab title="Robinhood Chain">

```bash
anvil --fork-url "https://rpc.mainnet.chain.robinhood.com"
```

</Tab>
</Tabs>

anvil prints the host and port it serves the fork on, and a list of funded test accounts with
their private keys. In a second terminal, point the scripts at the fork:

```bash
export RPC_URL="http://HostAndPortAnvilPrints"
export PRIVATE_KEY="0xTestAccountPrivateKey"
NETWORK="base" SEND="1" TOKEN="0xCoinAddress" ETH_IN="0.01" npx tsx curve-buy.ts
```

Replace `HostAndPortAnvilPrints` with the host and port anvil prints,
`0xTestAccountPrivateKey` with one of its test accounts' keys, and `0xCoinAddress` with a
coin's address. The fork answers with the network's own chain id, so the scripts' chain check
passes, and every transaction changes only the fork.

### Shared code

The contract addresses, the ABIs, the client, simulate-then-send, deadlines and slippage, the
quotes and the target-output search, the coin address search, and error decoding:

```ts examples/escapehub.ts expandable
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
```

[Source on GitHub](https://github.com/escapehub-ai/escapehub-docs/blob/main/evm/examples/escapehub.ts)

## Next

<Columns cols={2}>
  <Card title="Create a coin" icon="plus" href="/evm/create-coin">
    Creator-signed coins, whitelists and public launches.
  </Card>
  <Card title="Trade on the bonding curve" icon="chart-line" href="/evm/trading">
    Quote, buy, sell and graduate a coin.
  </Card>
  <Card title="Trade in the pool" icon="arrow-right-arrow-left" href="/evm/pools">
    Swap a graduated coin in its Uniswap v4 pool.
  </Card>
  <Card title="Creator fees and claims" icon="coins" href="/evm/fees">
    Cashback, Sharing and how each is claimed.
  </Card>
  <Card title="Events and errors" icon="bolt" href="/evm/events-and-errors">
    What each contract emits, and what its errors mean.
  </Card>
  <Card title="ABIs" icon="file-code" href="/evm/abi">
    The versioned ABI files and how to check them against the chain.
  </Card>
</Columns>
