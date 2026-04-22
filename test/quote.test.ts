import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { MarketPrices } from '../src/core/market-prices.js'
import type { Quote, HistoryResult, SearchResult } from '../src/types.js'
import { ConfigError, ValidationError } from '../src/errors.js'

const mocks = vi.hoisted(() => ({
	yahooQuote: vi.fn(),
	yahooHistory: vi.fn(),
	yahooSearch: vi.fn(),
	yahooKrQuote: vi.fn(),
	yahooKrHistory: vi.fn(),
	yahooKrSearch: vi.fn(),
	bithumbQuote: vi.fn(),
	bithumbHistory: vi.fn(),
	bithumbSearch: vi.fn(),
	binanceQuote: vi.fn(),
	binanceHistory: vi.fn(),
	binanceSearch: vi.fn(),
}))

vi.mock('../src/provider/yahoo', () => ({
	YahooProvider: vi.fn().mockImplementation((region: string) => ({
		meta: {
			name: region === 'KR' ? 'yahoo-kr' : 'yahoo',
			supportedMarkets: region === 'KR' ? ['stock:KR'] : ['stock:US'],
			rateLimits: { maxConcurrent: 3, maxPerMinute: 30 },
		},
		quote: region === 'KR' ? mocks.yahooKrQuote : mocks.yahooQuote,
		quotes: vi.fn(),
		history: region === 'KR' ? mocks.yahooKrHistory : mocks.yahooHistory,
		search: region === 'KR' ? mocks.yahooKrSearch : mocks.yahooSearch,
	})),
}))

vi.mock('../src/provider/bithumb', () => ({
	BithumbProvider: vi.fn().mockImplementation(() => ({
		meta: {
			name: 'bithumb',
			supportedMarkets: ['crypto'],
			rateLimits: { maxConcurrent: 5, maxPerMinute: 100 },
		},
		quote: mocks.bithumbQuote,
		quotes: vi.fn(),
		history: mocks.bithumbHistory,
		search: mocks.bithumbSearch,
	})),
}))

vi.mock('../src/provider/binance', () => ({
	BinanceProvider: vi.fn().mockImplementation(() => ({
		meta: {
			name: 'binance',
			supportedMarkets: ['crypto'],
			rateLimits: { maxConcurrent: 5, maxPerMinute: 120 },
		},
		quote: mocks.binanceQuote,
		quotes: vi.fn(),
		history: mocks.binanceHistory,
		search: mocks.binanceSearch,
	})),
}))

vi.mock('../src/provider/krx', () => ({
	KrxProvider: vi.fn().mockImplementation(() => ({
		meta: {
			name: 'krx',
			supportedMarkets: ['stock:KR'],
			rateLimits: { maxConcurrent: 1, maxPerMinute: 10 },
		},
		quote: vi.fn().mockRejectedValue(new Error('Not implemented')),
		quotes: vi.fn(),
		history: vi.fn().mockRejectedValue(new Error('Not implemented')),
		search: vi.fn().mockResolvedValue([]),
	})),
}))

vi.mock('../src/provider/coingecko', () => ({
	CoinGeckoProvider: vi.fn().mockImplementation(() => ({
		meta: {
			name: 'coingecko',
			supportedMarkets: ['crypto'],
			rateLimits: { maxConcurrent: 1, maxPerMinute: 10 },
		},
		quote: vi.fn().mockRejectedValue(new Error('Not implemented')),
		quotes: vi.fn(),
		history: vi.fn().mockRejectedValue(new Error('Not implemented')),
		search: vi.fn().mockResolvedValue([]),
	})),
}))

function makeQuote(overrides: Partial<Quote> = {}): Quote {
	return {
		canonical: 'stock:NYSE:AAPL',
		symbol: 'AAPL',
		name: 'Apple Inc.',
		market: 'stock:US',
		exchange: 'NYSE',
		provider: 'yahoo',
		price: 150.0,
		change: 2.5,
		changePercent: 1.7,
		high24h: 152.0,
		low24h: 148.0,
		open: 149.0,
		prevClose: 148.0,
		volume: 1000000,
		currency: 'USD',
		fetchedAt: new Date().toISOString(),
		...overrides,
	}
}

describe('MarketPrices', () => {
	let savedEnv: string | undefined

	beforeEach(() => {
		savedEnv = process.env.NODE_ENV
		process.env.NODE_ENV = 'development'
		vi.clearAllMocks()
	})

	afterEach(() => {
		process.env.NODE_ENV = savedEnv
	})

	describe('quote', () => {
		it('fetches US stock quote', async () => {
			const mp = new MarketPrices({ cache: 'none' })
			const expected = makeQuote()
			mocks.yahooQuote.mockResolvedValue(expected)

			const result = await mp.quote('AAPL')
			expect(result).toMatchObject(expected)
			expect(mocks.yahooQuote).toHaveBeenCalledWith('AAPL')
		})

		it('fetches KR stock quote', async () => {
			const mp = new MarketPrices({ cache: 'none' })
			const expected = makeQuote({
				symbol: '005930.KS',
				market: 'stock:KR',
				provider: 'yahoo-kr',
				price: 70000,
				currency: 'KRW',
			})
			mocks.yahooKrQuote.mockResolvedValue(expected)

			const result = await mp.quote('005930')
			expect(result).toMatchObject(expected)
			expect(mocks.yahooKrQuote).toHaveBeenCalledWith('005930.KS')
		})

		it('fetches crypto quote', async () => {
			const mp = new MarketPrices({ cache: 'none' })
			const expected = makeQuote({
				symbol: 'BTC',
				market: 'crypto',
				provider: 'bithumb',
				price: 50000000,
				currency: 'KRW',
			})
			mocks.bithumbQuote.mockResolvedValue(expected)

			const result = await mp.quote('BTC')
			expect(result).toMatchObject(expected)
			expect(mocks.bithumbQuote).toHaveBeenCalled()
		})

		it('throws ValidationError for ambiguous ticker without market', async () => {
			const mp = new MarketPrices({ cache: 'none' })

			await expect(mp.quote('SOL')).rejects.toThrow(ValidationError)
		})

		it('returns cached quote on cache hit', async () => {
			const mp = new MarketPrices({ cache: 'memory' })
			const expected = makeQuote()
			mocks.yahooQuote.mockResolvedValue(expected)

			await mp.quote('AAPL')
			const result = await mp.quote('AAPL')

			expect(result).toMatchObject(expected)
			expect(mocks.yahooQuote).toHaveBeenCalledTimes(1)
		})

		it('handles failover when first provider fails', async () => {
			const mp = new MarketPrices({ cache: 'none', providers: { fallback: true } })
			mocks.bithumbQuote.mockRejectedValue(new Error('Bithumb down'))
			const binanceResult = makeQuote({
				symbol: 'BTC',
				market: 'crypto',
				provider: 'binance',
			})
			mocks.binanceQuote.mockResolvedValue(binanceResult)

			const result = await mp.quote('BTC')
			expect(result.provider).toBe('binance')
		})

		it('uses single provider when failover is disabled', async () => {
			const mp = new MarketPrices({
				cache: 'none',
				providers: { fallback: false },
			})
			const expected = makeQuote()
			mocks.yahooQuote.mockResolvedValue(expected)

			const result = await mp.quote('AAPL')
			expect(result).toMatchObject(expected)
			expect(mocks.yahooQuote).toHaveBeenCalledTimes(1)
		})

		it('resolves SOL as crypto with market option', async () => {
			const mp = new MarketPrices({ cache: 'none' })
			const cryptoQuote = makeQuote({
				symbol: 'SOL',
				market: 'crypto',
				provider: 'bithumb',
			})
			mocks.bithumbQuote.mockResolvedValue(cryptoQuote)

			const result = await mp.quote('SOL', { market: 'crypto' })
			expect(result.market).toBe('crypto')
		})

		it('resolves SOL as stock with stock-first priority and market option', async () => {
			const mp = new MarketPrices({
				cache: 'none',
				marketPriority: ['stock:US', 'stock:KR', 'crypto'],
			})
			const stockQuote = makeQuote({ symbol: 'SOL' })
			mocks.yahooQuote.mockResolvedValue(stockQuote)

			const result = await mp.quote('SOL', { market: 'stock:US' })
			expect(result.market).toBe('stock:US')
		})
	})

	describe('quotes', () => {
		it('fetches multiple quotes returning Map', async () => {
			const mp = new MarketPrices({ cache: 'none' })
			mocks.yahooQuote.mockResolvedValue(makeQuote())
			mocks.bithumbQuote.mockResolvedValue(
				makeQuote({ symbol: 'BTC', market: 'crypto', provider: 'bithumb' }),
			)

			const results = await mp.quotes(['AAPL', 'BTC'])
			expect(results).toBeInstanceOf(Map)
			expect(results.size).toBe(2)
			expect(results.get('AAPL')).toHaveProperty('symbol', 'AAPL')
		})

		it('isolates individual failures in batch', async () => {
			const mp = new MarketPrices({
				cache: 'none',
				providers: { fallback: false },
			})
			mocks.yahooQuote.mockResolvedValue(makeQuote())
			mocks.bithumbQuote.mockRejectedValue(new Error('Bithumb down'))
			mocks.binanceQuote.mockRejectedValue(new Error('Binance down'))

			const results = await mp.quotes(['AAPL', 'BTC'])
			expect(results).toBeInstanceOf(Map)
			expect(results.size).toBe(2)
			const aaplResult = results.get('AAPL')!
			expect(aaplResult).toHaveProperty('symbol', 'AAPL')
			const btcResult = results.get('BTC')!
			// quote() wraps errors through retry/failover, so it's a MarketError
			expect(btcResult).toBeInstanceOf(Error)
		})
	})

	describe('search', () => {
		it('searches across all providers and deduplicates', async () => {
			const mp = new MarketPrices({ cache: 'none' })
			const usResult: SearchResult = {
				symbol: 'AAPL',
				name: 'Apple Inc.',
				market: 'stock:US',
			}
			const krResult: SearchResult = {
				symbol: '005930',
				name: 'Samsung Electronics',
				market: 'stock:KR',
			}

			mocks.yahooSearch.mockResolvedValue([usResult])
			mocks.yahooKrSearch.mockResolvedValue([krResult])
			mocks.bithumbSearch.mockResolvedValue([])
			mocks.binanceSearch.mockResolvedValue([])

			const results = await mp.search('Samsung')
			expect(results.length).toBeGreaterThanOrEqual(1)

			const keys = results.map((r) => `${r.symbol}:${r.market}`)
			expect(new Set(keys).size).toBe(keys.length)
		})
	})

	describe('history', () => {
		it('fetches price history', async () => {
			const mp = new MarketPrices({
				cache: 'none',
				providers: { fallback: false },
			})
			const historyResult: HistoryResult = {
				symbol: 'AAPL',
				market: 'stock:US',
				provider: 'yahoo',
				interval: '1d',
				bars: [
					{
						date: '2024-01-02',
						open: 150,
						high: 152,
						low: 149,
						close: 151,
						volume: 1000000,
					},
					{
						date: '2024-01-03',
						open: 151,
						high: 153,
						low: 150,
						close: 152,
						volume: 1100000,
					},
				],
			}
			mocks.yahooHistory.mockResolvedValue(historyResult)

			const result = await mp.history('AAPL', {
				range: '1mo',
				interval: '1d',
			})
			expect(result.bars).toHaveLength(2)
			expect(result.interval).toBe('1d')
		})
	})

	describe('commercial risk', () => {
		it('throws ConfigError in production without acknowledgment', () => {
			process.env.NODE_ENV = 'production'
			expect(() => new MarketPrices()).toThrow(ConfigError)
		})

		it('allows production with acknowledgment', () => {
			process.env.NODE_ENV = 'production'
			expect(
				() => new MarketPrices({ acknowledgeCommercialRisk: true }),
			).not.toThrow()
		})

		it('allows development without acknowledgment', () => {
			process.env.NODE_ENV = 'development'
			expect(() => new MarketPrices()).not.toThrow()
		})
	})

	describe('resolve', () => {
		it('detects collision for ambiguous tickers', async () => {
			const mp = new MarketPrices()
			const result = await mp.resolve('SOL')

			expect(result.hasCollision).toBe(true)
			expect(result.matches.length).toBeGreaterThan(1)
		})
	})

	describe('defaults', () => {
		it('creates instance with zero config', () => {
			const mp = new MarketPrices()
			expect(mp).toBeInstanceOf(MarketPrices)
		})
	})
})
