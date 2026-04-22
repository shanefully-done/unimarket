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
		it('throws ProviderError for not-yet-implemented API', async () => {
			await expect(provider.history('BTC', { range: '1mo', interval: '1d' })).rejects.toThrow(
				ProviderError,
			)
			await expect(provider.history('BTC', { range: '1mo', interval: '1d' })).rejects.toThrow(
				'Binance klines API not yet implemented',
			)
		})
	})
})
