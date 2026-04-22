import { describe, it, expect } from 'vitest'
import { Router } from '../src/core/router.js'
import { YahooProvider } from '../src/provider/yahoo.js'
import { BithumbProvider } from '../src/provider/bithumb.js'
import { BinanceProvider } from '../src/provider/binance.js'
import { KrxProvider } from '../src/provider/krx.js'
import { CoinGeckoProvider } from '../src/provider/coingecko.js'
import { ConfigError } from '../src/errors.js'
import type { ResolvedTicker } from '../src/types'

function makeTicker(overrides: Partial<ResolvedTicker> & Pick<ResolvedTicker, 'symbol' | 'market' | 'provider'>): ResolvedTicker {
	return {
		input: overrides.symbol,
		providerSymbol: overrides.symbol,
		explicit: false,
		...overrides,
	}
}

describe('Router', () => {
	describe('constructor', () => {
		it('uses default config when none provided', () => {
			const router = new Router()
			const providers = router.resolveProviders('crypto')
			expect(providers.length).toBeGreaterThanOrEqual(2)
			expect(providers[0]).toBeInstanceOf(BithumbProvider)
			expect(providers[1]).toBeInstanceOf(BinanceProvider)
		})
	})

	describe('getProvider', () => {
		it('returns correct provider for yahoo', () => {
			const router = new Router()
			const provider = router.getProvider('yahoo')
			expect(provider).toBeInstanceOf(YahooProvider)
		})

		it('returns correct provider for bithumb', () => {
			const router = new Router()
			const provider = router.getProvider('bithumb')
			expect(provider).toBeInstanceOf(BithumbProvider)
		})

		it('returns undefined for unknown ID', () => {
			const router = new Router()
			const provider = router.getProvider('nonexistent' as never)
			expect(provider).toBeUndefined()
		})
	})

	describe('resolveProvider', () => {
		it('returns correct provider for US stock ticker', () => {
			const router = new Router()
			const ticker = makeTicker({
				symbol: 'AAPL',
				market: 'stock:US',
				provider: 'yahoo',
			})
			const provider = router.resolveProvider(ticker)
			expect(provider).toBeInstanceOf(YahooProvider)
		})

		it('returns correct provider for KR stock ticker', () => {
			const router = new Router()
			const ticker = makeTicker({
				symbol: '005930.KS',
				market: 'stock:KR',
				provider: 'yahoo-kr',
			})
			const provider = router.resolveProvider(ticker)
			expect(provider).toBeInstanceOf(YahooProvider)
		})

		it('throws ConfigError for unknown provider ID', () => {
			const router = new Router()
			const ticker = makeTicker({
				symbol: 'FOO',
				market: 'stock:US',
				provider: 'nonexistent' as never,
			})
			expect(() => router.resolveProvider(ticker)).toThrow(ConfigError)
		})
	})

	describe('resolveProviders', () => {
		it('returns correct providers for crypto market (multiple)', () => {
			const router = new Router()
			const providers = router.resolveProviders('crypto')
			expect(providers.length).toBeGreaterThanOrEqual(2)
			expect(providers[0]).toBeInstanceOf(BithumbProvider)
			expect(providers[1]).toBeInstanceOf(BinanceProvider)
		})

		it('respects fallback config (stock:US includes krx)', () => {
			const router = new Router()
			const providers = router.resolveProviders('stock:US')
			expect(providers.length).toBe(2)
			expect(providers[0]).toBeInstanceOf(YahooProvider)
			expect(providers[1]).toBeInstanceOf(KrxProvider)
		})

		it('respects fallback config (stock:KR includes krx)', () => {
			const router = new Router()
			const providers = router.resolveProviders('stock:KR')
			expect(providers.length).toBe(2)
			expect(providers[0]).toBeInstanceOf(YahooProvider)
			expect(providers[1]).toBeInstanceOf(KrxProvider)
		})

		it('with fallback=true, crypto includes coingecko', () => {
			const router = new Router()
			const providers = router.resolveProviders('crypto')
			const hasCoinGecko = providers.some((p) => p instanceof CoinGeckoProvider)
			expect(hasCoinGecko).toBe(true)
		})

		it('with fallback=false returns only primary providers', () => {
			const router = new Router({ fallback: false })
			const usProviders = router.resolveProviders('stock:US')
			expect(usProviders.length).toBe(1)
			expect(usProviders[0]).toBeInstanceOf(YahooProvider)

			const krProviders = router.resolveProviders('stock:KR')
			expect(krProviders.length).toBe(1)
			expect(krProviders[0]).toBeInstanceOf(YahooProvider)

			const cryptoProviders = router.resolveProviders('crypto')
			const hasCoinGecko = cryptoProviders.some((p) => p instanceof CoinGeckoProvider)
			expect(hasCoinGecko).toBe(false)
		})

		it('deduplicates when primary is same as fallback', () => {
			const router = new Router({ krStocks: 'krx', fallback: true })
			const providers = router.resolveProviders('stock:KR')
			expect(providers.length).toBe(1)
			expect(providers[0]).toBeInstanceOf(KrxProvider)
		})

		it('respects custom single crypto provider', () => {
			const router = new Router({ crypto: 'bithumb', fallback: false })
			const providers = router.resolveProviders('crypto')
			expect(providers.length).toBe(1)
			expect(providers[0]).toBeInstanceOf(BithumbProvider)
		})
	})
})
