import type {
	Quote,
	HistoryResult,
	SearchResult,
	Market,
	MarketProviderId,
	ProviderMeta,
} from '../types'

export interface HistoryOptions {
	range?: string // '1d', '5d', '1mo', '3mo', '6mo', '1y', '5y', 'max'
	interval?: string // '1m', '5m', '15m', '30m', '1h', '1d', '1wk', '1mo'
	period1?: string // ISO date or Unix timestamp
	period2?: string // ISO date or Unix timestamp
}

export interface ProviderResponse<T> {
	data: T
	provider: MarketProviderId
	cached: boolean
	timestamp: number
}

export interface MarketProvider {
	readonly meta: ProviderMeta

	quote(symbol: string): Promise<Quote>
	quotes(symbols: string[]): Promise<Quote[]>
	history(symbol: string, options: HistoryOptions): Promise<HistoryResult>
	search(query: string): Promise<SearchResult[]>
}
