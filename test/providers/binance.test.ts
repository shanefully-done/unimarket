import { describe, it, expect, vi, beforeEach } from 'vitest'
import { BinanceProvider } from '../../src/provider/binance.js'
import { ProviderError } from '../../src/errors.js'

const mockFetch = vi.fn()
globalThis.fetch = mockFetch

const provider = new BinanceProvider()

const btcData = {
	symbol: 'BTCUSDT',
	lastPrice: '88755.46',
	priceChange: '-776.84',
	priceChangePercent: '-0.868',
	openPrice: '89532.30',
	highPrice: '89536.77',
	lowPrice: '88136.00',
	volume: '5770.94',
	quoteVolume: '513360640.44',
	closeTime: 1700000000000,
}

const ethData = {
	symbol: 'ETHUSDT',
	lastPrice: '3425.10',
	priceChange: '25.60',
	priceChangePercent: '0.75',
	openPrice: '3399.50',
	highPrice: '3450.00',
	lowPrice: '3380.00',
	volume: '12000.5',
	quoteVolume: '41000000.25',
	closeTime: 1700000001000,
}

describe('BinanceProvider', () => {
	beforeEach(() => {
		vi.clearAllMocks()
	})

	describe('meta', () => {
		it('returns correct metadata', () => {
			expect(provider.meta.name).toBe('binance')
			expect(provider.meta.supportedMarkets).toEqual(['crypto'])
			expect(provider.meta.rateLimits).toEqual({ maxConcurrent: 10, maxPerMinute: 3000 })
		})
	})

	describe('quote', () => {
		it('fetches BTC quote with correct URL and returns normalized Quote', async () => {
			mockFetch.mockResolvedValueOnce({
				ok: true,
				status: 200,
				json: () => Promise.resolve(btcData),
			})

			const result = await provider.quote('BTC')

			expect(mockFetch).toHaveBeenCalledWith('https://api.binance.com/api/v3/ticker/24hr?symbol=BTCUSDT')
			expect(result).toEqual({
				symbol: 'BTC',
				canonical: 'crypto:BINANCE:BTC',
				name: 'Bitcoin',
				market: 'crypto',
				exchange: 'BINANCE',
				provider: 'binance',
				price: 88755.46,
				change: -776.84,
				changePercent: -0.868,
				high24h: 89536.77,
				low24h: 88136.00,
				open: 89532.30,
				prevClose: 0,
				volume: 5770.94,
				quoteVolume: 513360640.44,
				currency: 'USDT',
				fetchedAt: expect.any(String),
			})
		})

		it('formats ETH symbol correctly as ETHUSDT', async () => {
			mockFetch.mockResolvedValueOnce({
				ok: true,
				status: 200,
				json: () => Promise.resolve(ethData),
			})

			const result = await provider.quote('ETH')

			expect(mockFetch).toHaveBeenCalledWith('https://api.binance.com/api/v3/ticker/24hr?symbol=ETHUSDT')
			expect(result.symbol).toBe('ETH')
			expect(result.price).toBe(3425.10)
			expect(result.currency).toBe('USDT')
		})

		it('throws ProviderError for invalid symbol (HTTP 400 with code)', async () => {
			mockFetch.mockResolvedValueOnce({
				ok: false,
				status: 400,
				json: () => Promise.resolve({ code: -1121, msg: 'Invalid symbol.' }),
			})

			try {
				await provider.quote('INVALID')
				expect.unreachable('Should have thrown')
			} catch (err) {
				expect(err).toBeInstanceOf(ProviderError)
				expect((err as ProviderError).message).toContain('Invalid symbol')
			}
		})

		it('converts all string values to Number', async () => {
			mockFetch.mockResolvedValueOnce({
				ok: true,
				status: 200,
				json: () => Promise.resolve(btcData),
			})

			const result = await provider.quote('BTC')

			expect(typeof result.price).toBe('number')
			expect(typeof result.change).toBe('number')
			expect(typeof result.changePercent).toBe('number')
			expect(typeof result.high24h).toBe('number')
			expect(typeof result.low24h).toBe('number')
			expect(typeof result.open).toBe('number')
			expect(typeof result.volume).toBe('number')
			expect(typeof result.quoteVolume).toBe('number')
		})

		it('maps priceChangePercent to changePercent', async () => {
			mockFetch.mockResolvedValueOnce({
				ok: true,
				status: 200,
				json: () => Promise.resolve(btcData),
			})

			const result = await provider.quote('BTC')
			expect(result.changePercent).toBe(-0.868)
		})

		it('maps highPrice→high24h, lowPrice→low24h, openPrice→open', async () => {
			mockFetch.mockResolvedValueOnce({
				ok: true,
				status: 200,
				json: () => Promise.resolve(btcData),
			})

			const result = await provider.quote('BTC')
			expect(result.high24h).toBe(89536.77)
			expect(result.low24h).toBe(88136.00)
			expect(result.open).toBe(89532.30)
		})

		it('maps volume and quoteVolume correctly', async () => {
			mockFetch.mockResolvedValueOnce({
				ok: true,
				status: 200,
				json: () => Promise.resolve(btcData),
			})

			const result = await provider.quote('BTC')
			expect(result.volume).toBe(5770.94)
			expect(result.quoteVolume).toBe(513360640.44)
		})

		it('throws ProviderError with retryable=true on fetch failure', async () => {
			mockFetch.mockRejectedValueOnce(new Error('network error'))

			try {
				await provider.quote('BTC')
				expect.unreachable('Should have thrown')
			} catch (err) {
				expect(err).toBeInstanceOf(ProviderError)
				expect((err as ProviderError).retryable).toBe(true)
			}
		})
	})

	describe('quotes', () => {
		it('fetches multiple quotes in parallel', async () => {
			mockFetch
				.mockResolvedValueOnce({
					ok: true,
					status: 200,
					json: () => Promise.resolve(btcData),
				})
				.mockResolvedValueOnce({
					ok: true,
					status: 200,
					json: () => Promise.resolve(ethData),
				})

			const results = await provider.quotes(['BTC', 'ETH'])

			expect(results).toHaveLength(2)
			expect(results[0].symbol).toBe('BTC')
			expect(results[1].symbol).toBe('ETH')
			expect(results[0].currency).toBe('USDT')
			expect(results[1].currency).toBe('USDT')
		})
	})

	describe('search', () => {
		it('returns matching SearchResult for BTC query', async () => {
			const results = await provider.search('BTC')

			expect(results.length).toBeGreaterThanOrEqual(1)
			const btc = results.find(r => r.symbol === 'BTC')
			expect(btc).toEqual({
				symbol: 'BTC',
				name: 'Bitcoin',
				market: 'crypto',
				exchange: 'binance',
				type: 'crypto',
			})
		})
	})

	describe('history', () => {
		const binanceKlines = [
			[
				1705219200000,
				'87000.00',
				'87800.00',
				'86500.00',
				'87500.00',
				'3200.00',
				1705305599999,
				'279500000.00',
				45000,
				'1600.00',
				'139800000.00',
				'0',
			],
			[
				1705305600000,
				'87500.00',
				'88200.00',
				'87000.00',
				'88000.00',
				'4500.50',
				1705391999999,
				'395700000.00',
				55000,
				'2250.25',
				'197925000.00',
				'0',
			],
			[
				1705392000000,
				'88000.00',
				'89500.00',
				'87800.00',
				'88755.00',
				'5770.94',
				1705478399999,
				'513360640.44',
				65000,
				'2885.47',
				'256680320.22',
				'0',
			],
		]

		it('fetches daily klines with correct URL and returns bars', async () => {
			mockFetch.mockResolvedValueOnce({
				ok: true,
				status: 200,
				json: () => Promise.resolve(binanceKlines),
			})

			const result = await provider.history('BTC', { range: '1mo', interval: '1d' })

			expect(mockFetch).toHaveBeenCalledWith(
				'https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=1d&limit=30',
			)
			expect(result.bars).toHaveLength(3)
			expect(result.bars[0]).toEqual({
				date: '2024-01-14',
				open: 87000,
				high: 87800,
				low: 86500,
				close: 87500,
				volume: 3200,
			})
			expect(result.bars[2]).toEqual({
				date: '2024-01-16',
				open: 88000,
				high: 89500,
				low: 87800,
				close: 88755,
				volume: 5770.94,
			})
		})

		it('maps interval 1wk to 1w', async () => {
			mockFetch.mockResolvedValueOnce({
				ok: true,
				status: 200,
				json: () => Promise.resolve([]),
			})

			await provider.history('BTC', { interval: '1wk', range: '1mo' })

			expect(mockFetch).toHaveBeenCalledWith(
				expect.stringContaining('interval=1w'),
			)
		})

		it('maps interval 1mo to 1M', async () => {
			mockFetch.mockResolvedValueOnce({
				ok: true,
				status: 200,
				json: () => Promise.resolve([]),
			})

			await provider.history('BTC', { interval: '1mo', range: '1mo' })

			expect(mockFetch).toHaveBeenCalledWith(
				expect.stringContaining('interval=1M'),
			)
		})

		it('maps range to correct limit', async () => {
			mockFetch.mockResolvedValueOnce({
				ok: true,
				status: 200,
				json: () => Promise.resolve([]),
			})

			await provider.history('BTC', { range: '3mo', interval: '1d' })

			expect(mockFetch).toHaveBeenCalledWith(
				expect.stringContaining('limit=90'),
			)
		})

		it('throws ProviderError on HTTP error', async () => {
			mockFetch.mockResolvedValueOnce({
				ok: false,
				status: 400,
				json: () => Promise.resolve({ code: -1121, msg: 'Invalid symbol.' }),
			})

			try {
				await provider.history('INVALID', { range: '1mo', interval: '1d' })
				expect.unreachable('Should have thrown')
			} catch (err) {
				expect(err).toBeInstanceOf(ProviderError)
				expect((err as ProviderError).message).toContain('Invalid symbol')
			}
		})

		it('throws ProviderError with retryable=true on fetch failure', async () => {
			mockFetch.mockRejectedValueOnce(new Error('network error'))

			try {
				await provider.history('BTC', { range: '1mo', interval: '1d' })
				expect.unreachable('Should have thrown')
			} catch (err) {
				expect(err).toBeInstanceOf(ProviderError)
				expect((err as ProviderError).retryable).toBe(true)
			}
		})

		it('returns correct HistoryResult shape', async () => {
			mockFetch.mockResolvedValueOnce({
				ok: true,
				status: 200,
				json: () => Promise.resolve(binanceKlines),
			})

			const result = await provider.history('BTC', { range: '1mo', interval: '1d' })

			expect(result).toEqual({
				symbol: 'BTC',
				market: 'crypto',
				provider: 'binance',
				interval: '1d',
				bars: expect.arrayContaining([
					expect.objectContaining({
						date: expect.any(String),
						open: expect.any(Number),
						high: expect.any(Number),
						low: expect.any(Number),
						close: expect.any(Number),
						volume: expect.any(Number),
					}),
				]),
			})
		})
	})

	describe('symbol normalization (resolver path)', () => {
		it('quote accepts BTCUSDT from resolver without doubling suffix', async () => {
			mockFetch.mockResolvedValueOnce({
				ok: true,
				status: 200,
				json: () => Promise.resolve(btcData),
			})

			const result = await provider.quote('BTCUSDT')

			expect(mockFetch).toHaveBeenCalledWith('https://api.binance.com/api/v3/ticker/24hr?symbol=BTCUSDT')
			expect(result.symbol).toBe('BTC')
			expect(result.canonical).toBe('crypto:BINANCE:BTC')
		})

		it('history accepts BTCUSDT from resolver without doubling suffix', async () => {
			mockFetch.mockResolvedValueOnce({
				ok: true,
				status: 200,
				json: () => Promise.resolve([
					[1705219200000, '87000.00', '87800.00', '86500.00', '87500.00', '3200.00', 1705305599999],
				]),
			})

			const result = await provider.history('BTCUSDT', { range: '1mo', interval: '1d' })

			expect(mockFetch).toHaveBeenCalledWith('https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=1d&limit=30')
			expect(result.symbol).toBe('BTC')
		})
	})
})
