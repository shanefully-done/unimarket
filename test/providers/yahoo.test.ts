import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ProviderError, NotFoundError } from '../../src/errors.js'

const mockQuote = vi.fn()
const mockHistorical = vi.fn()
const mockSearch = vi.fn()

vi.mock('yahoo-finance2', () => {
	return {
		default: class {
			quote = mockQuote
			historical = mockHistorical
			search = mockSearch
		},
	}
})

// Import after mock setup
const { YahooProvider } = await import('../../src/provider/yahoo.js')

const usProvider = new YahooProvider('US')
const krProvider = new YahooProvider('KR')

describe('YahooProvider', () => {
	beforeEach(() => {
		vi.clearAllMocks()
	})

	describe('meta', () => {
		it('returns correct metadata', () => {
			expect(usProvider.meta.name).toBe('yahoo')
			expect(usProvider.meta.supportedMarkets).toEqual(['stock:US', 'stock:KR'])
			expect(usProvider.meta.rateLimits).toEqual({ maxConcurrent: 3, maxPerMinute: 30 })
		})
	})

	describe('quote', () => {
		it('normalizes US stock quote', async () => {
			mockQuote.mockResolvedValue({
				symbol: 'AAPL',
				shortName: 'Apple Inc.',
				regularMarketPrice: 189.50,
				regularMarketChange: 2.30,
				regularMarketChangePercent: 1.23,
				regularMarketDayHigh: 191.00,
				regularMarketDayLow: 187.50,
				regularMarketOpen: 188.00,
				regularMarketVolume: 54000000,
				currency: 'USD',
				regularMarketTime: 1700000000,
			})

			const result = await usProvider.quote('AAPL')

			expect(result).toEqual({
				symbol: 'AAPL',
				canonical: 'stock:NYSE:AAPL',
				name: 'Apple Inc.',
				market: 'stock:US',
				exchange: 'NYSE',
				provider: 'yahoo',
				price: 189.50,
				change: 2.30,
				changePercent: 1.23,
				high24h: 191.00,
				low24h: 187.50,
				open: 188.00,
				prevClose: 0,
				volume: 54000000,
				currency: 'USD',
				fetchedAt: expect.any(String),
			})
		})

		it('normalizes KR stock quote', async () => {
			mockQuote.mockResolvedValue({
				symbol: '005930.KS',
				shortName: 'Samsung Electronics',
				regularMarketPrice: 72000,
				regularMarketChange: 1500,
				regularMarketChangePercent: 2.13,
				regularMarketDayHigh: 73000,
				regularMarketDayLow: 70500,
				regularMarketOpen: 71000,
				regularMarketVolume: 12345678,
				currency: 'KRW',
				regularMarketTime: 1700000100,
			})

			const result = await krProvider.quote('005930.KS')

			expect(result).toEqual({
				symbol: '005930.KS',
				canonical: 'stock:NYSE:005930',
				name: 'Samsung Electronics',
				market: 'stock:KR',
				exchange: 'NYSE',
				provider: 'yahoo-kr',
				price: 72000,
				change: 1500,
				changePercent: 2.13,
				high24h: 73000,
				low24h: 70500,
				open: 71000,
				prevClose: 0,
				volume: 12345678,
				currency: 'KRW',
				fetchedAt: expect.any(String),
			})
		})

		it('throws ProviderError for invalid symbol', async () => {
			mockQuote.mockRejectedValue(new Error('Not Found'))

			await expect(usProvider.quote('INVALID_SYMBOL')).rejects.toThrow(ProviderError)
		})

		it('handles null values in yahoo response gracefully', async () => {
			mockQuote.mockResolvedValue({
				symbol: 'AAPL',
				regularMarketPrice: 150,
				regularMarketChange: null,
				regularMarketChangePercent: null,
				regularMarketDayHigh: null,
				regularMarketDayLow: null,
				regularMarketOpen: null,
				regularMarketVolume: null,
				currency: null,
				regularMarketTime: null,
			})

			const result = await usProvider.quote('AAPL')

			expect(result.price).toBe(150)
			expect(result.change).toBe(0)
			expect(result.changePercent).toBe(0)
			expect(result.high24h).toBe(0)
			expect(result.low24h).toBe(0)
			expect(result.open).toBe(0)
			expect(result.volume).toBe(0)
			expect(result.currency).toBe('USD')
			expect(typeof result.fetchedAt).toBe('string')
		})

		it('throws NotFoundError when no price data', async () => {
			mockQuote.mockResolvedValue({ symbol: 'NOPE' })

			await expect(usProvider.quote('NOPE')).rejects.toThrow(NotFoundError)
		})
	})

	describe('quotes', () => {
		it('fetches multiple quotes', async () => {
			mockQuote
				.mockResolvedValueOnce({
					symbol: 'AAPL',
					regularMarketPrice: 189,
					regularMarketChange: 2,
					regularMarketChangePercent: 1,
					regularMarketDayHigh: 191,
					regularMarketDayLow: 188,
					regularMarketOpen: 188,
					regularMarketVolume: 50000000,
					currency: 'USD',
					regularMarketTime: 1700000000,
				})
				.mockResolvedValueOnce({
					symbol: 'MSFT',
					regularMarketPrice: 378,
					regularMarketChange: 5,
					regularMarketChangePercent: 1.3,
					regularMarketDayHigh: 380,
					regularMarketDayLow: 373,
					regularMarketOpen: 375,
					regularMarketVolume: 22000000,
					currency: 'USD',
					regularMarketTime: 1700000000,
				})

			const results = await usProvider.quotes(['AAPL', 'MSFT'])

			expect(results).toHaveLength(2)
			expect(results[0].symbol).toBe('AAPL')
			expect(results[1].symbol).toBe('MSFT')
		})

		it('returns empty array for empty input', async () => {
			const results = await usProvider.quotes([])
			expect(results).toEqual([])
		})
	})

	describe('history', () => {
		it('returns HistoryResult with bars', async () => {
			mockHistorical.mockResolvedValue([
				{ date: '2024-01-02', open: 185, high: 190, low: 184, close: 189, volume: 50000000, adjClose: 189 },
				{ date: '2024-01-03', open: 189, high: 192, low: 188, close: 191, volume: 45000000, adjClose: 191 },
			])

			const result = await usProvider.history('AAPL', { range: '1mo', interval: '1d' })

			expect(result.symbol).toBe('AAPL')
			expect(result.market).toBe('stock:US')
			expect(result.provider).toBe('yahoo')
			expect(result.interval).toBe('1d')
			expect(result.bars).toHaveLength(2)
			expect(result.bars[0]).toEqual({
				date: '2024-01-02',
				open: 185,
				high: 190,
				low: 184,
				close: 189,
				volume: 50000000,
				adjClose: 189,
			})
		})
	})

	describe('search', () => {
		it('returns SearchResult[] with at least one result', async () => {
			mockSearch.mockResolvedValue({
				quotes: [
					{ symbol: 'AAPL', shortname: 'Apple Inc.', exchange: 'NMS', quoteType: 'EQUITY' },
					{ symbol: 'AAPL34.SA', shortname: 'Apple', exchange: 'SAO', quoteType: 'EQUITY' },
				],
			})

			const results = await usProvider.search('Apple')

			expect(results.length).toBeGreaterThanOrEqual(1)
			expect(results[0].symbol).toBe('AAPL')
			expect(results[0].name).toBe('Apple Inc.')
			expect(results[0].market).toBe('stock:US')
			expect(results[0].type).toBe('equity')
		})

		it('detects KR market from .KS suffix', async () => {
			mockSearch.mockResolvedValue({
				quotes: [
					{ symbol: '005930.KS', shortname: 'Samsung', exchange: 'KSC', quoteType: 'EQUITY' },
				],
			})

			const results = await krProvider.search('Samsung')

			expect(results[0].market).toBe('stock:KR')
		})

		it('detects KR market from .KQ suffix', async () => {
			mockSearch.mockResolvedValue({
				quotes: [
					{ symbol: '035720.KQ', shortname: 'Kakao', exchange: 'KOE', quoteType: 'EQUITY' },
				],
			})

			const results = await krProvider.search('Kakao')

			expect(results[0].market).toBe('stock:KR')
		})

		it('filters to EQUITY and ETF quoteTypes only', async () => {
			mockSearch.mockResolvedValue({
				quotes: [
					{ symbol: 'AAPL', shortname: 'Apple Inc.', quoteType: 'EQUITY' },
					{ symbol: 'SPY', shortname: 'S&P 500 ETF', quoteType: 'ETF' },
					{ symbol: 'AAPL-options', quoteType: 'OPTION' },
					{ symbol: 'EURUSD=X', quoteType: 'CURRENCY' },
				],
			})

			const results = await usProvider.search('Apple')

			expect(results).toHaveLength(2)
			expect(results.every((r) => r.symbol !== 'AAPL-options')).toBe(true)
		})
	})
})
