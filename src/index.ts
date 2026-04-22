export { MarketPrices } from './core/market-prices.js'

export type {
	Market,
	MarketProviderId,
	Exchange,
	Currency,
	Quote,
	HistoryBar,
	HistoryResult,
	SearchResult,
	ResolvedTicker,
	TickerMatch,
	CacheConfig,
	ProviderConfig,
	MarketPricesConfig,
	ProviderRateLimit,
	ProviderMeta,
} from './types.js'

export type { HistoryOptions } from './provider/types.js'

export {
	DEFAULT_CACHE_TTL,
	DEFAULT_MARKET_PRIORITY,
	DEFAULT_PROVIDER_CONFIG,
} from './types.js'

export {
	MarketError,
	ProviderError,
	ValidationError,
	NotFoundError,
	ConfigError,
} from './errors.js'

export const PROVIDERS = {
	YAHOO: 'yahoo' as const,
	YAHOO_KR: 'yahoo-kr' as const,
	BITHUMB: 'bithumb' as const,
	BINANCE: 'binance' as const,
	KRX: 'krx' as const,
	COINGECKO: 'coingecko' as const,
}

export const VERSION = '0.1.0'
