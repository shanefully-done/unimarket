import { describe, it, expect } from 'vitest'
import { TickerResolver } from '../src/ticker/resolver.js'
import { resolveUsStock } from '../src/ticker/us-stocks.js'
import { resolveKrStock } from '../src/ticker/kr-stocks.js'
import { resolveCrypto } from '../src/ticker/crypto.js'
import { ValidationError } from '../src/errors.js'

const resolver = new TickerResolver()

describe('resolveUsStock', () => {
	it('resolves US stock ticker (AAPL)', () => {
		const result = resolveUsStock('AAPL')
		expect(result).toEqual({
			input: 'AAPL',
			canonical: 'stock:NYSE:AAPL',
			symbol: 'AAPL',
			name: 'AAPL',
			market: 'stock:US',
			exchange: 'NYSE',
			provider: 'yahoo',
			providerSymbol: 'AAPL',
			providerIds: { yahoo: 'AAPL' },
			explicit: false,
		})
	})

	it('rejects lowercase', () => {
		expect(resolveUsStock('aapl')).toBeNull()
	})

	it('rejects >5 chars', () => {
		expect(resolveUsStock('AAPLXX')).toBeNull()
	})
})

describe('resolveKrStock', () => {
	it('resolves KOSPI code 005930 → .KS', () => {
		const result = resolveKrStock('005930')
		expect(result).toMatchObject({
			input: '005930',
			canonical: 'stock:KRX:005930',
			symbol: '005930',
			name: '삼성전자',
			nameEn: 'Samsung Electronics',
			market: 'stock:KR',
			exchange: 'KRX',
			provider: 'yahoo-kr',
			providerSymbol: '005930.KS',
			providerIds: { 'yahoo-kr': '005930.KS' },
			explicit: false,
		})
	})

	it('resolves KOSDAQ code 086520 → .KQ', () => {
		const result = resolveKrStock('086520')
		expect(result).toMatchObject({
			input: '086520',
			canonical: 'stock:KRX:086520',
			market: 'stock:KR',
			exchange: 'KRX',
			provider: 'yahoo-kr',
			providerSymbol: '086520.KQ',
			providerIds: { 'yahoo-kr': '086520.KQ' },
			explicit: false,
		})
	})

	it('returns null for unknown KR code (999999)', () => {
		expect(resolveKrStock('999999')).toBeNull()
	})
})

describe('resolveCrypto', () => {
	it('resolves BTC → crypto/BITHUMB', () => {
		const result = resolveCrypto('BTC', ['bithumb', 'binance'])
		expect(result).toEqual({
			input: 'BTC',
			canonical: 'crypto:BITHUMB:BTC',
			symbol: 'BTC',
			name: 'Bitcoin',
			market: 'crypto',
			exchange: 'BITHUMB',
			provider: 'bithumb',
			providerSymbol: 'BTC',
			providerIds: { bithumb: 'BTC', binance: 'BTCUSDT', coingecko: 'bitcoin' },
			explicit: false,
		})
	})

	it('falls back to binance when bithumb is null (TIA)', () => {
		const result = resolveCrypto('TIA', ['bithumb', 'binance'])
		expect(result).toEqual({
			input: 'TIA',
			canonical: 'crypto:BINANCE:TIA',
			symbol: 'TIA',
			name: 'Celestia',
			market: 'crypto',
			exchange: 'BINANCE',
			provider: 'binance',
			providerSymbol: 'TIAUSDT',
			providerIds: { binance: 'TIAUSDT', coingecko: 'celestia' },
			explicit: false,
		})
	})

	it('returns null for unknown symbol', () => {
		expect(resolveCrypto('UNKNOWN', ['bithumb'])).toBeNull()
	})
})

describe('TickerResolver', () => {
	it('resolves US stock ticker (AAPL)', () => {
		const match = resolver.resolve('AAPL')
		expect(match.hasCollision).toBe(false)
		expect(match.matches[0]).toMatchObject({
			input: 'AAPL',
			canonical: 'stock:NYSE:AAPL',
			symbol: 'AAPL',
			name: 'AAPL',
			market: 'stock:US',
			exchange: 'NYSE',
			provider: 'yahoo',
			providerSymbol: 'AAPL',
			providerIds: { yahoo: 'AAPL' },
			explicit: false,
		})
	})

	it('resolves US stock with suffix (BRK.B)', () => {
		const match = resolver.resolve('BRK.B')
		expect(match.hasCollision).toBe(false)
		expect(match.matches[0].symbol).toBe('BRK')
		expect(match.matches[0].market).toBe('stock:US')
		expect(match.matches[0].providerSymbol).toBe('BRK.B')
	})

	it('resolves KR stock by code (005930)', () => {
		const match = resolver.resolve('005930')
		expect(match.hasCollision).toBe(false)
		expect(match.matches[0].market).toBe('stock:KR')
		expect(match.matches[0].providerSymbol).toBe('005930.KS')
		expect(match.matches[0].exchange).toBe('KRX')
	})

	it('resolves KR stock as KOSDAQ (086520)', () => {
		const match = resolver.resolve('086520')
		expect(match.hasCollision).toBe(false)
		expect(match.matches[0].providerSymbol).toBe('086520.KQ')
	})

	it('resolves crypto by symbol (BTC)', () => {
		const match = resolver.resolve('BTC')
		expect(match.hasCollision).toBe(false)
		expect(match.matches[0].market).toBe('crypto')
		expect(match.matches[0].provider).toBe('bithumb')
		expect(match.matches[0].exchange).toBe('BITHUMB')
	})

	it('resolves with explicit crypto: prefix', () => {
		const match = resolver.resolve('crypto:SOL')
		expect(match.hasCollision).toBe(false)
		expect(match.matches[0].market).toBe('crypto')
		expect(match.matches[0].explicit).toBe(true)
	})

	it('resolves with explicit stock:US: prefix', () => {
		const match = resolver.resolve('stock:US:SOL')
		expect(match.hasCollision).toBe(false)
		expect(match.matches[0].market).toBe('stock:US')
		expect(match.matches[0].explicit).toBe(true)
	})

	it('throws ValidationError for unrecognized input', () => {
		expect(() => resolver.resolve('!!!')).toThrow(ValidationError)
		expect(() => resolver.resolve('!!!')).toThrow('Unrecognized ticker: !!!')
	})

	it('collision symbol SOL returns multiple matches', () => {
		const match = resolver.resolve('SOL')
		expect(match.hasCollision).toBe(true)
		expect(match.matches.length).toBeGreaterThanOrEqual(2)

		const markets = match.matches.map((m) => m.market)
		expect(markets).toContain('crypto')
		expect(markets).toContain('stock:US')
	})

	it('collision resolved by market priority', () => {
		const match = resolver.resolve('SOL')
		expect(match.matches[0].market).toBe('crypto')
	})

	it('resolveAll processes multiple inputs', () => {
		const results = resolver.resolveAll(['BTC', 'AAPL', '005930'])
		expect(results).toHaveLength(3)
		expect(results[0].matches[0].market).toBe('crypto')
		expect(results[1].matches[0].market).toBe('stock:US')
		expect(results[2].matches[0].market).toBe('stock:KR')
	})
})
