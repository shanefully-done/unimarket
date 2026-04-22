# market-prices

> Unified market data layer for US stocks, Korean stocks (KRX), and cryptocurrencies

![npm version](https://img.shields.io/npm/v/market-prices)
![license](https://img.shields.io/npm/l/market-prices)
![node](https://img.shields.io/node/v/market-prices)

One API to fetch quotes, historical data, and ticker search across US equities, Korean equities, and crypto. Write your code once, switch providers without changing a line.

## Installation

```bash
npm install market-prices
```

Requires Node.js 18 or later.

## Quick Start

```typescript
import { MarketPrices } from 'market-prices'

const mp = new MarketPrices()

// US stock
const apple = await mp.quote('AAPL')
console.log(apple.price) // 192.53

// Korean stock (6-digit code)
const samsung = await mp.quote('005930') // Samsung Electronics
console.log(samsung.price) // 83000 (KRW)

// Cryptocurrency
const btc = await mp.quote('BTC')
console.log(btc.price) // 143250000 (KRW, via Bithumb)
```

## API Reference

### `new MarketPrices(config?)`

Creates a new instance. Accepts an optional configuration object.

```typescript
import { MarketPrices } from 'market-prices'

const mp = new MarketPrices({
  providers: { crypto: 'binance' },
  cache: { type: 'memory', ttl: { quote: 30_000 } },
})
```

See [Configuration](#configuration) for all options.

---

### `quote(symbol, options?)`

Fetch a real-time quote for a single ticker.

```typescript
const quote = await mp.quote('AAPL')
// or disambiguate on collision
const sol = await mp.quote('SOL', { market: 'crypto' })
```

Returns `Promise<Quote>`:

| Field | Type | Description |
|-------|------|-------------|
| `symbol` | `string` | Normalized symbol |
| `market` | `Market` | `'stock:US'`, `'stock:KR'`, or `'crypto'` |
| `provider` | `MarketProviderId` | Which provider returned this data |
| `price` | `number` | Current / last price |
| `change` | `number` | Price change from previous close |
| `changePercent` | `number` | Percentage change |
| `high` | `number` | Day high |
| `low` | `number` | Day low |
| `open` | `number` | Day open |
| `volume` | `number` | Trade volume |
| `quoteVolume` | `number?` | Quote volume (crypto only) |
| `currency` | `string` | `'USD'`, `'KRW'`, or `'USDT'` |
| `timestamp` | `number` | Unix timestamp (ms) |

---

### `quotes(symbols, options?)`

Batch fetch quotes. Resolves each symbol independently, so you can mix markets.

```typescript
const results = await mp.quotes(['AAPL', '005930', 'BTC'])
```

Returns `Promise<Quote[]>`.

---

### `resolve(symbol)`

Resolve a ticker without fetching data. Useful for checking which market and provider a symbol maps to, or detecting collisions.

```typescript
const match = await mp.resolve('SOL')
// {
//   input: 'SOL',
//   matches: [
//     { input: 'SOL', symbol: 'SOL', market: 'crypto', provider: 'bithumb', ... },
//     { input: 'SOL', symbol: 'SOL', market: 'stock:US', provider: 'yahoo', ... },
//   ],
//   hasCollision: true
// }
```

Returns `Promise<TickerMatch>`:

| Field | Type | Description |
|-------|------|-------------|
| `input` | `string` | The original input string |
| `matches` | `ResolvedTicker[]` | All matching tickers |
| `hasCollision` | `boolean` | `true` when multiple markets match |

---

### `search(query)`

Search across all markets. Returns deduplicated results from every configured provider.

```typescript
const results = await mp.search('samsung')
// [
//   { symbol: '005930', name: 'Samsung Electronics', market: 'stock:KR', ... },
//   ...
// ]
```

Returns `Promise<SearchResult[]>`.

---

### `history(symbol, options?)`

Fetch historical OHLCV data.

```typescript
const data = await mp.history('AAPL', { range: '3mo', interval: '1d' })
console.log(data.bars.length) // ~63 trading days
```

Options:

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `range` | `string` | `'1mo'` | `'1d'`, `'5d'`, `'1mo'`, `'3mo'`, `'6mo'`, `'1y'`, `'5y'`, `'max'` |
| `interval` | `string` | `'1d'` | `'1m'`, `'5m'`, `'15m'`, `'30m'`, `'1h'`, `'1d'`, `'1wk'`, `'1mo'` |
| `market` | `Market` | auto | Disambiguate on collision |

Returns `Promise<HistoryResult>`:

| Field | Type | Description |
|-------|------|-------------|
| `symbol` | `string` | Normalized symbol |
| `market` | `Market` | Resolved market |
| `provider` | `MarketProviderId` | Data source |
| `interval` | `string` | Bar interval |
| `bars` | `HistoryBar[]` | OHLCV bars |

Each `HistoryBar`:

| Field | Type | Description |
|-------|------|-------------|
| `date` | `string` | ISO date string |
| `open` | `number` | |
| `high` | `number` | |
| `low` | `number` | |
| `close` | `number` | |
| `volume` | `number` | |
| `adjClose` | `number?` | Split/dividend adjusted close |

## Configuration

```typescript
const mp = new MarketPrices({
  providers: {
    usStocks: 'yahoo',
    krStocks: 'yahoo-kr',
    crypto: ['bithumb', 'binance'],
    fallback: true,
  },
  cache: {
    type: 'memory',
    ttl: { quote: 30_000, history: 300_000 },
    maxSize: 500,
  },
  marketPriority: ['crypto', 'stock:US', 'stock:KR'],
  acknowledgeCommercialRisk: false,
})
```

### Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `providers` | `ProviderConfig` | see below | Which providers to use for each market |
| `providers.usStocks` | `MarketProviderId` | `'yahoo'` | US stock data source |
| `providers.krStocks` | `MarketProviderId` | `'yahoo-kr'` | Korean stock data source |
| `providers.crypto` | `MarketProviderId \| MarketProviderId[]` | `['bithumb', 'binance']` | Crypto data source(s). Accepts an array for failover |
| `providers.fallback` | `boolean` | `true` | Try next provider if the first one fails |
| `cache` | `CacheConfig \| 'memory' \| 'none'` | `'memory'` | Caching strategy |
| `cache.type` | `'memory' \| 'none'` | `'memory'` | Cache backend |
| `cache.ttl` | `object` | see below | TTL in ms per operation |
| `cache.ttl.quote` | `number` | `15000` | 15 seconds |
| `cache.ttl.history` | `number` | `120000` | 2 minutes |
| `cache.ttl.ticker` | `number` | `3600000` | 1 hour |
| `cache.ttl.search` | `number` | `3600000` | 1 hour |
| `cache.maxSize` | `number` | unlimited | Max cached entries |
| `marketPriority` | `Market[]` | `['crypto', 'stock:US', 'stock:KR']` | Order to resolve ambiguous tickers |
| `acknowledgeCommercialRisk` | `boolean` | `false` | Required in production (see below) |

## Ticker Resolution

When you pass a symbol like `'AAPL'` or `'BTC'`, the library figures out which market and provider to use. It works in stages.

### Stage 1: Explicit prefix

Use `market:SYMBOL` to skip detection.

```typescript
await mp.quote('stock:US:AAPL')    // US stock, no ambiguity
await mp.quote('stock:KR:005930')  // Korean stock
await mp.quote('crypto:BTC')       // Cryptocurrency
```

### Stage 2: Pattern detection

Without a prefix, the resolver matches against known patterns.

| Market | Pattern | Examples |
|--------|---------|----------|
| US stocks | `[A-Z]{1,5}` (optionally `.[A-Z]`) | `AAPL`, `GOOGL`, `BRK.B` |
| Korean stocks | `\d{6}` (must exist in KRX data) | `005930`, `035720` |
| Crypto | Lookup table (~200 coins) | `BTC`, `ETH`, `SOL`, `DOGE` |

### Stage 3: Provider mapping

After the market is identified, the symbol gets converted into whatever the provider expects. For example, Korean stock `005930` becomes `005930.KS` (KOSPI) or `005930.KQ` (KOSDAQ) for Yahoo Finance.

### Collisions

Some tickers exist in multiple markets. Known collisions: `SOL`, `KEY`, `SCT`, `PLC`, `NEIRO`, `CMT`, `LUNA`.

When a collision is detected, `quote()` and `history()` throw a `ValidationError` asking you to specify a market:

```typescript
// throws ValidationError
await mp.quote('SOL')

// works fine
await mp.quote('SOL', { market: 'crypto' })
await mp.quote('SOL', { market: 'stock:US' })
```

Collision resolution follows `marketPriority`. The default is `['crypto', 'stock:US', 'stock:KR']`, so if you call `resolve('SOL')` you'll see crypto listed first.

## Providers

| Provider | Markets | Currency | Notes |
|----------|---------|----------|-------|
| **Yahoo Finance** (`yahoo`) | US stocks | USD | Uses unofficial API. See [Commercial Risk](#commercial-risk). |
| **Yahoo Finance KR** (`yahoo-kr`) | Korean stocks | KRW | Same Yahoo API, Korean market suffixes (`.KS`, `.KQ`) |
| **Bithumb** (`bithumb`) | Crypto | KRW | Korean crypto exchange |
| **Binance** (`binance`) | Crypto | USDT | International crypto exchange |
| **KRX** (`krx`) | Korean stocks | KRW | Stub, not yet implemented |
| **CoinGecko** (`coingecko`) | Crypto | USD | Stub, not yet implemented |

When `providers.fallback` is `true` (the default), the library tries the next provider in the chain if the first one fails. For crypto, the default chain is Bithumb then Binance.

## Error Handling

All errors inherit from `MarketError`, which extends the native `Error` class.

```
MarketError
├── ProviderError     // provider returned an error or timed out
├── ValidationError   // invalid ticker, ambiguous symbol, bad input
├── NotFoundError     // symbol not found in any provider
└── ConfigError       // misconfiguration
```

Every error has a `retryable` boolean. Provider errors from network timeouts or rate limits set `retryable: true`. Validation and config errors are never retryable.

```typescript
import { MarketPrices, ProviderError, ValidationError } from 'market-prices'

try {
  const quote = await mp.quote('SOL')
} catch (err) {
  if (err instanceof ValidationError) {
    // Ambiguous ticker, specify a market
    const quote = await mp.quote('SOL', { market: 'crypto' })
  }
  if (err instanceof ProviderError && err.retryable) {
    // Network issue, safe to retry
    console.log(`Provider ${err.provider} failed: ${err.message}`)
  }
}
```

Errors also carry optional `provider`, `market`, and `symbol` fields for programmatic handling.

## Commercial Risk

This library uses **unofficial APIs**, most notably Yahoo Finance, which is not a public API and may violate their Terms of Service. It could stop working at any time, and using it in a commercial product carries risk.

By default, the library works in development. In production (`NODE_ENV=production`), it throws a `ConfigError` unless you explicitly acknowledge this risk:

```typescript
const mp = new MarketPrices({
  acknowledgeCommercialRisk: true,
})
```

This flag does not change behavior. It just confirms you understand the implications.

## License

MIT © Shane Lx
