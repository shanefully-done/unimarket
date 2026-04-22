import YahooFinance from 'yahoo-finance2'
import type { Quote, HistoryResult, HistoryBar, SearchResult, Market, MarketProviderId, Exchange, Currency, ProviderMeta } from '../types'
import type { MarketProvider, HistoryOptions } from './types'
import { ProviderError, NotFoundError } from '../errors'

interface YahooClient {
	quote(symbol: string): Promise<unknown>
	historical(symbol: string, options: { period1: string; period2: string; interval: string }): Promise<unknown[]>
	search(query: string): Promise<unknown>
}

function toMarket(market: 'US' | 'KR'): Market {
	return market === 'US' ? 'stock:US' : 'stock:KR'
}

function toProvider(market: 'US' | 'KR'): MarketProviderId {
	return market === 'US' ? 'yahoo' : 'yahoo-kr'
}

function toExchange(market: 'US' | 'KR'): Exchange {
	return 'NYSE' // Simplified; Yahoo serves both NYSE and NASDAQ
}

function toCurrency(market: 'US' | 'KR'): Currency {
	return market === 'US' ? 'USD' : 'KRW'
}

function rangeToPeriod1(range: string): Date {
	const now = new Date()
	switch (range) {
		case '1d':
			now.setDate(now.getDate() - 1)
			return now
		case '5d':
			now.setDate(now.getDate() - 5)
			return now
		case '1mo':
			now.setMonth(now.getMonth() - 1)
			return now
		case '3mo':
			now.setMonth(now.getMonth() - 3)
			return now
		case '6mo':
			now.setMonth(now.getMonth() - 6)
			return now
		case '1y':
			now.setFullYear(now.getFullYear() - 1)
			return now
		case '5y':
			now.setFullYear(now.getFullYear() - 5)
			return now
		default:
			now.setFullYear(now.getFullYear() - 1)
			return now
	}
}

function safeNum(value: number | null | undefined): number {
	return value ?? 0
}

function formatDate(date: Date): string {
	const iso = date.toISOString()
	return iso.split('T')[0]
}

export class YahooProvider implements MarketProvider {
	private client: YahooClient
	private market: 'US' | 'KR'

	constructor(market: 'US' | 'KR') {
		this.client = new YahooFinance() as unknown as YahooClient
		this.market = market
	}

	readonly meta: ProviderMeta = {
		name: 'yahoo',
		supportedMarkets: ['stock:US', 'stock:KR'],
		rateLimits: { maxConcurrent: 3, maxPerMinute: 30 },
	}

	async quote(symbol: string): Promise<Quote> {
		try {
			const raw = await this.client.quote(symbol)
			const result = raw as Record<string, unknown>

			if (!result || !result.regularMarketPrice) {
				throw new NotFoundError(symbol, toMarket(this.market))
			}

			const exchange = toExchange(this.market)
			const currency = toCurrency(this.market)

			return {
				canonical: `stock:${exchange}:${symbol.replace(/\.[A-Z]+$/, '')}`,
				symbol,
				name: (result.shortName as string) ?? (result.longName as string) ?? symbol,
				market: toMarket(this.market),
				exchange,
				currency,
				provider: toProvider(this.market),
				price: safeNum(result.regularMarketPrice as number | null | undefined),
				change: safeNum(result.regularMarketChange as number | null | undefined),
				changePercent: safeNum(result.regularMarketChangePercent as number | null | undefined),
				high24h: safeNum(result.regularMarketDayHigh as number | null | undefined),
				low24h: safeNum(result.regularMarketDayLow as number | null | undefined),
				open: safeNum(result.regularMarketOpen as number | null | undefined),
				prevClose: safeNum(result.regularMarketPreviousClose as number | null | undefined),
				volume: safeNum(result.regularMarketVolume as number | null | undefined),
				fetchedAt: new Date().toISOString(),
			}
		} catch (err) {
			if (err instanceof NotFoundError) throw err
			throw new ProviderError(toProvider(this.market), `Failed to fetch quote for ${symbol}`, {
				symbol,
				market: toMarket(this.market),
				retryable: true,
				cause: err instanceof Error ? err : new Error(String(err)),
			})
		}
	}

	async quotes(symbols: string[]): Promise<Quote[]> {
		if (symbols.length === 0) return []

		const results = await Promise.allSettled(
			symbols.map((s) => this.quote(s)),
		)

		const quotes: Quote[] = []
		for (const result of results) {
			if (result.status === 'fulfilled') {
				quotes.push(result.value)
			}
		}
		return quotes
	}

	async history(symbol: string, options: HistoryOptions): Promise<HistoryResult> {
		try {
			const interval = options.interval ?? '1d'
			const period1 = options.period1
				? options.period1
				: formatDate(rangeToPeriod1(options.range ?? '1y'))

			const period2 = options.period2 ?? formatDate(new Date())

			const bars = await this.client.historical(symbol, {
				period1,
				period2,
				interval,
			})

			const mappedBars: HistoryBar[] = (Array.isArray(bars) ? bars : []).map(
				(bar) => {
					const b = bar as Record<string, unknown>
					const date = b.date
					return {
						date: typeof date === 'string'
							? date
							: new Date(date as number | Date).toISOString().split('T')[0],
						open: safeNum(b.open as number | null | undefined),
						high: safeNum(b.high as number | null | undefined),
						low: safeNum(b.low as number | null | undefined),
						close: safeNum(b.close as number | null | undefined),
						volume: safeNum(b.volume as number | null | undefined),
						adjClose: b.adjClose != null ? (b.adjClose as number) : undefined,
					}
				},
			)

			return {
				symbol,
				market: toMarket(this.market),
				provider: toProvider(this.market),
				interval,
				bars: mappedBars,
			}
		} catch (err) {
			throw new ProviderError(toProvider(this.market), `Failed to fetch history for ${symbol}`, {
				symbol,
				market: toMarket(this.market),
				retryable: true,
				cause: err instanceof Error ? err : new Error(String(err)),
			})
		}
	}

	async search(query: string): Promise<SearchResult[]> {
		try {
			const raw = await this.client.search(query)
			const searchResult = raw as Record<string, unknown>
			const quotes = (searchResult.quotes ?? []) as Record<string, unknown>[]

			return quotes
				.filter((q) =>
					q.quoteType === 'EQUITY' || q.quoteType === 'ETF',
				)
				.map((q) => {
					const symbol = (q.symbol as string) ?? ''
					const suffix = symbol.slice(-3)
					const market: Market = suffix === '.KS' || suffix === '.KQ'
						? 'stock:KR'
						: 'stock:US'

					return {
						symbol,
						name: (q.shortname ?? q.longname ?? '') as string,
						market,
						exchange: q.exchange as string | undefined,
						type: typeof q.quoteType === 'string' ? q.quoteType.toLowerCase() : undefined,
					}
				})
		} catch (err) {
			throw new ProviderError(toProvider(this.market), `Failed to search for "${query}"`, {
				market: toMarket(this.market),
				retryable: true,
				cause: err instanceof Error ? err : new Error(String(err)),
			})
		}
	}
}
