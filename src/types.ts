export type Market = 'stock:US' | 'stock:KR' | 'crypto'

export type MarketProviderId = 'yahoo' | 'yahoo-kr' | 'bithumb' | 'binance' | 'krx' | 'coingecko'

export interface Quote {
	symbol: string
	market: Market
	provider: MarketProviderId
	price: number
	change: number
	changePercent: number
	high: number
	low: number
	open: number
	volume: number
	quoteVolume?: number
	currency: string
	timestamp: number
}

export interface HistoryBar {
	date: string
	open: number
	high: number
	low: number
	close: number
	volume: number
	adjClose?: number
}

export interface HistoryResult {
	symbol: string
	market: Market
	provider: MarketProviderId
	interval: string
	bars: HistoryBar[]
}

export interface SearchResult {
	symbol: string
	name: string
	market: Market
	exchange?: string
	type?: string
}

export interface ResolvedTicker {
	input: string
	symbol: string
	market: Market
	provider: MarketProviderId
	providerSymbol: string
	explicit: boolean
}

export interface TickerMatch {
	input: string
	matches: ResolvedTicker[]
	hasCollision: boolean
}

export interface CacheConfig {
	type: 'memory' | 'none'
	ttl?: {
		quote?: number
		history?: number
		ticker?: number
		search?: number
	}
	maxSize?: number
}

export interface ProviderConfig {
	usStocks?: MarketProviderId
	krStocks?: MarketProviderId
	crypto?: MarketProviderId | MarketProviderId[]
	fallback?: boolean
}

export interface MarketPricesConfig {
	providers?: ProviderConfig
	cache?: CacheConfig | 'memory' | 'none'
	marketPriority?: Market[]
	acknowledgeCommercialRisk?: boolean
}

export interface ProviderRateLimit {
	maxConcurrent: number
	maxPerMinute: number
}

export interface ProviderMeta {
	name: string
	supportedMarkets: Market[]
	rateLimits: ProviderRateLimit
}

export const DEFAULT_CACHE_TTL = {
	quote: 15_000,
	history: 120_000,
	ticker: 3_600_000,
	search: 3_600_000,
} as const

export const DEFAULT_MARKET_PRIORITY: Market[] = ['crypto', 'stock:US', 'stock:KR']

type ResolvedProviderConfig = Omit<Required<ProviderConfig>, 'crypto'> & {
	crypto: MarketProviderId[]
}

export const DEFAULT_PROVIDER_CONFIG: ResolvedProviderConfig = {
	usStocks: 'yahoo',
	krStocks: 'yahoo-kr',
	crypto: ['bithumb', 'binance'],
	fallback: true,
}
