import { describe, it, expect, vi, beforeEach } from 'vitest'
import { BithumbProvider } from '../../src/provider/bithumb.js'
import { ProviderError } from '../../src/errors.js'

const mockFetch = vi.fn()
globalThis.fetch = mockFetch

const provider = new BithumbProvider()

function mockBithumbResponse(data: Record<string, string>, status = '0000', message?: string) {
	return {
		status,
		...(message ? { message } : {}),
		data,
	}
}

const btcData = {
	opening_price: '88500000',
	closing_price: '88755000',
	min_price: '88136000',
	max_price: '89536000',
	units_traded_24H: '5770.94',
	acc_trade_value_24H: '513360640.44',
	fluctate_24H: '-776000',
	fluctate_rate_24H: '-0.87',
}

const ethData = {
	opening_price: '3400000',
	closing_price: '3425000',
	min_price: '3380000',
	max_price: '3450000',
	units_traded_24H: '12000.5',
	acc_trade_value_24H: '41000000.25',
	fluctate_24H: '25000',
	fluctate_rate_24H: '0.74',
}

describe('BithumbProvider', () => {
	beforeEach(() => {
		vi.clearAllMocks()
	})

	describe('meta', () => {
		it('returns correct metadata', () => {
			expect(provider.meta.name).toBe('bithumb')
			expect(provider.meta.supportedMarkets).toEqual(['crypto'])
			expect(provider.meta.rateLimits).toEqual({ maxConcurrent: 10, maxPerMinute: 9000 })
		})
	})

	describe('quote', () => {
		it('fetches BTC quote with correct URL and returns normalized Quote', async () => {
			mockFetch.mockResolvedValueOnce({
				ok: true,
				json: () => Promise.resolve(mockBithumbResponse(btcData)),
			})

			const result = await provider.quote('BTC')

			expect(mockFetch).toHaveBeenCalledWith('https://api.bithumb.com/public/ticker/BTC_KRW')
			expect(result).toEqual({
				symbol: 'BTC',
				canonical: 'crypto:BITHUMB:BTC',
				name: 'Bitcoin',
				market: 'crypto',
				exchange: 'BITHUMB',
				provider: 'bithumb',
				price: 88755000,
				change: -776000,
				changePercent: -0.87,
				high24h: 89536000,
				low24h: 88136000,
				open: 88500000,
				prevClose: 0,
				volume: 5770.94,
				quoteVolume: 513360640.44,
				currency: 'KRW',
				fetchedAt: expect.any(String),
			})
		})

		it('fetches ETH quote correctly', async () => {
			mockFetch.mockResolvedValueOnce({
				ok: true,
				json: () => Promise.resolve(mockBithumbResponse(ethData)),
			})

			const result = await provider.quote('ETH')

			expect(mockFetch).toHaveBeenCalledWith('https://api.bithumb.com/public/ticker/ETH_KRW')
			expect(result.symbol).toBe('ETH')
			expect(result.price).toBe(3425000)
			expect(result.currency).toBe('KRW')
		})

		it('throws ProviderError for invalid symbol (non-0000 status)', async () => {
			mockFetch.mockResolvedValueOnce({
				ok: true,
				json: () => Promise.resolve(mockBithumbResponse({}, '5500', 'Invalid Api Key')),
			})

			try {
				await provider.quote('INVALID')
				expect.unreachable('Should have thrown')
			} catch (err) {
				expect(err).toBeInstanceOf(ProviderError)
				expect((err as ProviderError).message).toContain('Invalid Api Key')
			}
		})

		it('converts all string values to Number', async () => {
			mockFetch.mockResolvedValueOnce({
				ok: true,
				json: () => Promise.resolve(mockBithumbResponse(btcData)),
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

		it('maps fluctate_rate_24H to changePercent', async () => {
			mockFetch.mockResolvedValueOnce({
				ok: true,
				json: () => Promise.resolve(mockBithumbResponse(btcData)),
			})

			const result = await provider.quote('BTC')
			expect(result.changePercent).toBe(-0.87)
		})

		it('maps acc_trade_value_24H to quoteVolume', async () => {
			mockFetch.mockResolvedValueOnce({
				ok: true,
				json: () => Promise.resolve(mockBithumbResponse(btcData)),
			})

			const result = await provider.quote('BTC')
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

		it('throws ProviderError when data is missing', async () => {
			mockFetch.mockResolvedValueOnce({
				ok: true,
				json: () => Promise.resolve({ status: '0000' }),
			})

			await expect(provider.quote('BTC')).rejects.toThrow(ProviderError)
		})
	})

	describe('quotes', () => {
		it('fetches multiple quotes in parallel', async () => {
			mockFetch
				.mockResolvedValueOnce({
					ok: true,
					json: () => Promise.resolve(mockBithumbResponse(btcData)),
				})
				.mockResolvedValueOnce({
					ok: true,
					json: () => Promise.resolve(mockBithumbResponse(ethData)),
				})

			const results = await provider.quotes(['BTC', 'ETH'])

			expect(results).toHaveLength(2)
			expect(results[0].symbol).toBe('BTC')
			expect(results[1].symbol).toBe('ETH')
			expect(results[0].currency).toBe('KRW')
			expect(results[1].currency).toBe('KRW')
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
				exchange: 'bithumb',
				type: 'crypto',
			})
		})

		it('matches by name case-insensitively', async () => {
			const results = await provider.search('bit')
			expect(results.some(r => r.symbol === 'BTC')).toBe(true)
		})

		it('returns empty for non-matching query', async () => {
			const results = await provider.search('zzzznotreal')
			expect(results).toEqual([])
		})
	})

	describe('history', () => {
		const bithumbCandles = [
			{
				market: 'KRW-BTC',
				candle_date_time_kst: '2024-01-16T09:00:00',
				opening_price: '88000000',
				high_price: '89500000',
				low_price: '87800000',
				trade_price: '88755000',
				candle_acc_trade_volume: '5770.94',
				timestamp: 1705392000000,
			},
			{
				market: 'KRW-BTC',
				candle_date_time_kst: '2024-01-15T09:00:00',
				opening_price: '87500000',
				high_price: '88200000',
				low_price: '87000000',
				trade_price: '88000000',
				candle_acc_trade_volume: '4500.50',
				timestamp: 1705305600000,
			},
			{
				market: 'KRW-BTC',
				candle_date_time_kst: '2024-01-14T09:00:00',
				opening_price: '87000000',
				high_price: '87800000',
				low_price: '86500000',
				trade_price: '87500000',
				candle_acc_trade_volume: '3200.00',
				timestamp: 1705219200000,
			},
		]

		it('fetches daily candles with correct URL and returns chronological bars', async () => {
			mockFetch.mockResolvedValueOnce({
				ok: true,
				json: () => Promise.resolve(bithumbCandles),
			})

			const result = await provider.history('BTC', { range: '1mo', interval: '1d' })

			expect(mockFetch).toHaveBeenCalledWith('https://api.bithumb.com/v1/candles/days?market=KRW-BTC&count=30')
			expect(result.bars).toHaveLength(3)

			expect(result.bars[0].date).toBe('2024-01-14')
			expect(result.bars[1].date).toBe('2024-01-15')
			expect(result.bars[2].date).toBe('2024-01-16')

			const first = result.bars[0]
			expect(first).toEqual({
				date: '2024-01-14',
				open: 87000000,
				high: 87800000,
				low: 86500000,
				close: 87500000,
				volume: 3200,
			})
		})

		it('maps interval to correct unit', async () => {
			mockFetch.mockResolvedValueOnce({
				ok: true,
				json: () => Promise.resolve([]),
			})

			await provider.history('BTC', { interval: '1wk', range: '1mo' })

			expect(mockFetch).toHaveBeenCalledWith(
				expect.stringContaining('/v1/candles/weeks?'),
			)
		})

		it('maps range to correct count', async () => {
			mockFetch.mockResolvedValueOnce({
				ok: true,
				json: () => Promise.resolve([]),
			})

			await provider.history('BTC', { range: '3mo', interval: '1d' })

			expect(mockFetch).toHaveBeenCalledWith(
				expect.stringContaining('count=90'),
			)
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
				json: () => Promise.resolve(bithumbCandles),
			})

			const result = await provider.history('BTC', { range: '1mo', interval: '1d' })

			expect(result).toEqual({
				symbol: 'BTC',
				market: 'crypto',
				provider: 'bithumb',
				interval: '1d',
				bars: expect.any(Array),
			})
			expect(result.bars).toHaveLength(3)
		})

		it('throws ProviderError for invalid symbol (non-array error response)', async () => {
			mockFetch.mockResolvedValueOnce({
				ok: true,
				json: () => Promise.resolve({ error: { name: 404, message: 'Code not found' } }),
			})

			try {
				await provider.history('INVALIDSYM', { range: '1mo', interval: '1d' })
				expect.unreachable('Should have thrown')
			} catch (err) {
				expect(err).toBeInstanceOf(ProviderError)
				expect((err as ProviderError).message).toContain('Code not found')
			}
		})

		it('does NOT silently return empty bars for error responses', async () => {
			mockFetch.mockResolvedValueOnce({
				ok: true,
				json: () => Promise.resolve({ error: { message: 'bad request' } }),
			})

			try {
				const result = await provider.history('BTC', { range: '1mo', interval: '1d' })
				expect.unreachable('Should have thrown ProviderError, not returned empty bars')
			} catch (err) {
				expect(err).toBeInstanceOf(ProviderError)
			}
		})
	})
})
