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
