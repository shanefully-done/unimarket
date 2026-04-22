import type {
	Market,
	Quote,
	HistoryResult,
	SearchResult,
	TickerMatch,
	MarketPricesConfig,
	ProviderConfig,
	CacheConfig,
} from '../types.js'
import {
	DEFAULT_CACHE_TTL,
	DEFAULT_MARKET_PRIORITY,
	DEFAULT_PROVIDER_CONFIG,
} from '../types.js'
import { Router } from './router.js'
import { TickerResolver } from '../ticker/resolver.js'
import { createCache } from '../cache/index.js'
import type { Cache } from '../cache/types.js'
import { withRetry } from '../utils/retry.js'
import { failover } from '../utils/failover.js'
import type { HistoryOptions } from '../provider/types.js'
import { ConfigError, ValidationError } from '../errors.js'

declare const process: { env: { NODE_ENV?: string } }

interface ResolvedConfig {
	providers: ProviderConfig
	cache: CacheConfig | 'memory' | 'none'
	marketPriority: Market[]
	acknowledgeCommercialRisk: boolean
	cacheTtl: {
		quote: number
		history: number
		ticker: number
		search: number
	}
}

function resolveConfig(config: MarketPricesConfig): ResolvedConfig {
	const cacheInput = config.cache ?? 'memory'
	const cacheConfig: CacheConfig | 'memory' | 'none' =
		typeof cacheInput === 'string' ? cacheInput : cacheInput

	const customTtl = typeof cacheInput === 'object' ? cacheInput.ttl : undefined

	return {
		providers: {
			usStocks: config.providers?.usStocks ?? DEFAULT_PROVIDER_CONFIG.usStocks,
			krStocks: config.providers?.krStocks ?? DEFAULT_PROVIDER_CONFIG.krStocks,
			crypto: config.providers?.crypto ?? [...DEFAULT_PROVIDER_CONFIG.crypto],
			fallback: config.providers?.fallback ?? DEFAULT_PROVIDER_CONFIG.fallback,
		},
		cache: cacheConfig,
		marketPriority: config.marketPriority ?? [...DEFAULT_MARKET_PRIORITY],
		acknowledgeCommercialRisk: config.acknowledgeCommercialRisk ?? false,
		cacheTtl: {
			quote: customTtl?.quote ?? DEFAULT_CACHE_TTL.quote,
			history: customTtl?.history ?? DEFAULT_CACHE_TTL.history,
			ticker: customTtl?.ticker ?? DEFAULT_CACHE_TTL.ticker,
			search: customTtl?.search ?? DEFAULT_CACHE_TTL.search,
		},
	}
}

/** Merge resolved ticker metadata into the provider-returned quote */
function mergeTickerIntoQuote(ticker: { canonical: string; name: string; nameEn?: string; exchange: import('../types.js').Exchange }, quote: Quote): Quote {
	return {
		...quote,
		canonical: quote.canonical || ticker.canonical,
		name: quote.name || ticker.name,
		...(ticker.nameEn ? { nameEn: ticker.nameEn } : {}),
		exchange: quote.exchange || ticker.exchange,
	}
}

export class MarketPrices {
	private config: ResolvedConfig
	private router: Router
	private resolver: TickerResolver
	private cache: Cache

	constructor(config: MarketPricesConfig = {}) {
		if (
			process.env.NODE_ENV === 'production' &&
			!config.acknowledgeCommercialRisk
		) {
			throw new ConfigError(
				'This library uses unofficial APIs (e.g. Yahoo Finance) which may violate their Terms of Service. ' +
					'Set acknowledgeCommercialRisk: true in config to proceed in production.',
			)
		}

		this.config = resolveConfig(config)
		this.router = new Router(this.config.providers)
		this.resolver = new TickerResolver(this.config.providers)
		this.cache = createCache(this.config.cache)
	}

	async quote(
		symbol: string,
		options?: { market?: Market },
	): Promise<Quote> {
		const match = this.resolver.resolve(symbol, this.config.marketPriority)

		if (match.hasCollision && !options?.market) {
			throw new ValidationError(
				`Ambiguous ticker "${symbol}" matches multiple markets: ` +
					match.matches.map((m) => `${m.market} (${m.providerSymbol})`).join(', ') +
					'. Specify a market via options.market.',
			)
		}

		const resolved =
			match.hasCollision && options?.market
				? match.matches.filter((m) => m.market === options.market)
				: match.matches

		if (resolved.length === 0) {
			throw new ValidationError(
				`No ticker found for "${symbol}" in market "${options?.market ?? 'any'}"`,
			)
		}

		const ticker = resolved[0]

		const cached = await this.cache.get(
			`quote:${ticker.providerSymbol}`,
			ticker.provider,
		)
		if (cached) return cached as Quote

		let quoteResult: Quote

		if (this.config.providers.fallback) {
			const providers = this.router.resolveProviders(ticker.market)
			const failoverFns = providers.map((p) => ({
				name: p.meta.name,
				fn: () => p.quote(ticker.providerSymbol),
			}))
			quoteResult = await failover(failoverFns)
		} else {
			const provider = this.router.resolveProvider(ticker)
			quoteResult = await withRetry(() => provider.quote(ticker.providerSymbol))
		}

		// Merge resolved ticker metadata into the quote
		quoteResult = mergeTickerIntoQuote(ticker, quoteResult)

		await this.cache.set(
			`quote:${ticker.providerSymbol}`,
			quoteResult,
			ticker.provider,
		)

		return quoteResult
	}

	async quotes(
		symbols: string[],
		options?: { market?: Market },
	): Promise<Map<string, Quote | import('../errors.js').MarketError>> {
		const results = await Promise.allSettled(
			symbols.map(async (s) => {
				try {
					const quote = await this.quote(s, options)
					return [s, quote] as const
				} catch (err) {
					return [s, err as import('../errors.js').MarketError] as const
				}
			}),
		)

		const map = new Map<string, Quote | import('../errors.js').MarketError>()
		for (const result of results) {
			if (result.status === 'fulfilled') {
				const [symbol, value] = result.value
				map.set(symbol, value)
			}
		}
		return map
	}

	async resolve(symbol: string): Promise<TickerMatch> {
		return this.resolver.resolve(symbol, this.config.marketPriority)
	}

	async search(query: string): Promise<SearchResult[]> {
		const cacheKey = `search:${query}`
		const cached = await this.cache.get(cacheKey)
		if (cached) return cached as SearchResult[]

		const allMarkets: Market[] = ['stock:US', 'stock:KR', 'crypto']
		const providerSets = allMarkets.map((m) => this.router.resolveProviders(m))
		const allProviders = [...new Set(providerSets.flat())]

		const results = await Promise.all(
			allProviders.map((p) => p.search(query)),
		)

		const merged = results.flat()
		const seen = new Set<string>()
		const deduped: SearchResult[] = []
		for (const result of merged) {
			const key = `${result.symbol}:${result.market}`
			if (!seen.has(key)) {
				seen.add(key)
				deduped.push(result)
			}
		}

		await this.cache.set(cacheKey, deduped)

		return deduped
	}

	async history(
		symbol: string,
		options?: HistoryOptions & { market?: Market },
	): Promise<HistoryResult> {
		const match = this.resolver.resolve(symbol, this.config.marketPriority)

		if (match.hasCollision && !options?.market) {
			throw new ValidationError(
				`Ambiguous ticker "${symbol}" matches multiple markets: ` +
					match.matches.map((m) => `${m.market} (${m.providerSymbol})`).join(', ') +
					'. Specify a market via options.market.',
			)
		}

		const resolved =
			match.hasCollision && options?.market
				? match.matches.filter((m) => m.market === options.market)
				: match.matches

		if (resolved.length === 0) {
			throw new ValidationError(
				`No ticker found for "${symbol}" in market "${options?.market ?? 'any'}"`,
			)
		}

		const ticker = resolved[0]
		const range = options?.range ?? '1mo'
		const interval = options?.interval ?? '1d'

		const cacheKey = `history:${ticker.providerSymbol}:${range}:${interval}`
		const cached = await this.cache.get(
			cacheKey,
			ticker.provider,
		)
		if (cached) return cached as HistoryResult

		const provider = this.router.resolveProvider(ticker)
		const result = await withRetry(() =>
			provider.history(ticker.providerSymbol, { range, interval }),
		)

		await this.cache.set(cacheKey, result, ticker.provider)

		return result
	}
}
