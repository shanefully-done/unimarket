export type Market = 'stock:US' | 'stock:KR' | 'crypto'

export type MarketProviderId = 'yahoo' | 'yahoo-kr' | 'bithumb' | 'binance' | 'krx' | 'coingecko'

export type Exchange = 'NASDAQ' | 'NYSE' | 'KRX' | 'BITHUMB' | 'BINANCE' | 'COINGECKO'

export type Currency = 'USD' | 'KRW' | 'USDT'

export interface Quote {
	/** Canonical identifier: asset_type:exchange:symbol */
	canonical: string
	/** Display symbol (e.g., AAPL, 005930, BTC) */
	symbol: string
	/** Full name (e.g., Apple Inc., 삼성전자, Bitcoin) */
	name: string
	/** English name where applicable */
	nameEn?: string
	market: Market
	exchange: Exchange
	currency: Currency
	/** Current/last traded price */
	price: number
	/** Absolute price change from previous close */
	change: number
	/** Percentage change from previous close */
	changePercent: number
	/** 24h high price */
	high24h: number
	/** 24h low price */
	low24h: number
	/** Day open price */
	open: number
	/** Previous closing price */
	prevClose: number
	/** 24h trading volume */
	volume: number
	/** Quote volume (crypto only) */
	quoteVolume?: number
	/** Market capitalization (if available) */
	marketCap?: number
	/** Circulating supply (if available) */
	circulatingSupply?: number
	/** Data source provider name */
	provider: MarketProviderId
	/** ISO 8601 timestamp of when data was fetched */
	fetchedAt: string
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
	/** Original user input */
	input: string
	/** Canonical identifier: asset_type:exchange:symbol */
	canonical: string
	/** Display symbol */
	symbol: string
	/** Full name */
	name: string
	/** English name */
	nameEn?: string
	/** Detected or specified market */
	market: Market
	/** Exchange */
	exchange: Exchange
	/** Data source provider */
	provider: MarketProviderId
	/** Provider-specific symbol for the selected provider */
	providerSymbol: string
	/** Provider-specific IDs for all configured providers */
	providerIds: Record<string, string>
	/** Whether the market was explicitly specified by the user */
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
