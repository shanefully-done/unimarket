import type { Quote, HistoryResult, HistoryBar, SearchResult, Exchange, Currency, ProviderMeta } from '../types'
import type { MarketProvider, HistoryOptions } from './types'
import { ProviderError } from '../errors'
import cryptoIds from '../data/crypto-ids.json'

interface BithumbTickerResponse {
	status: string
	data?: {
		opening_price: string
		closing_price: string
		min_price: string
		max_price: string
		units_traded_24H: string
		acc_trade_value_24H: string
		fluctate_24H: string
		fluctate_rate_24H: string
	}
	message?: string
}

interface BithumbCandleResponse {
	market: string
	candle_date_time_kst: string
	opening_price: number | string
	high_price: number | string
	low_price: number | string
	trade_price: number | string
	candle_acc_trade_volume: number | string
	timestamp: number
}

function mapIntervalToUnit(interval: string): string {
	const map: Record<string, string> = {
		'1m': 'minutes/1',
		'5m': 'minutes/5',
		'15m': 'minutes/15',
		'30m': 'minutes/30',
		'1h': 'minutes/60',
		'1d': 'days',
		'1wk': 'weeks',
		'1mo': 'months',
	}
	return map[interval] ?? 'days'
}

function mapRangeToCount(range: string): number {
	const map: Record<string, number> = {
		'1d': 1,
		'5d': 5,
		'1mo': 30,
		'3mo': 90,
		'6mo': 180,
		'1y': 200,
		'5y': 200,
		'max': 200,
	}
	return map[range] ?? 30
}

function formatDateFromBithumb(dt: string): string {
	return dt.split('T')[0]
}

export class BithumbProvider implements MarketProvider {
	private baseUrl = 'https://api.bithumb.com'

	readonly meta: ProviderMeta = {
		name: 'bithumb',
		supportedMarkets: ['crypto'],
		rateLimits: { maxConcurrent: 10, maxPerMinute: 9000 },
	}

	private fetch = (globalThis as unknown as { fetch(input: string): Promise<{ json(): Promise<unknown> }> }).fetch

	async quote(symbol: string): Promise<Quote> {
		const url = `${this.baseUrl}/public/ticker/${symbol}_KRW`

		let json: BithumbTickerResponse
		try {
			const response = await this.fetch(url)
			json = await response.json() as BithumbTickerResponse
		} catch (cause) {
			throw new ProviderError('bithumb', `Failed to fetch ${symbol}: ${(cause as Error).message}`, {
				retryable: true,
				cause: cause as Error,
			})
		}

		if (json.status !== '0000') {
			throw new ProviderError('bithumb', json.message ?? `API error ${json.status} for ${symbol}`)
		}

		if (!json.data) {
			throw new ProviderError('bithumb', `No data in response for ${symbol}`)
		}

		const d = json.data
		const exchange: Exchange = 'BITHUMB'
		const currency: Currency = 'KRW'
		const entry = (cryptoIds as Record<string, { name: string }>)[symbol]

		return {
			canonical: `crypto:${exchange}:${symbol}`,
			symbol,
			name: entry?.name ?? symbol,
			market: 'crypto',
			exchange,
			currency,
			provider: 'bithumb',
			price: Number(d.closing_price),
			change: Number(d.fluctate_24H),
			changePercent: Number(d.fluctate_rate_24H),
			high24h: Number(d.max_price),
			low24h: Number(d.min_price),
			open: Number(d.opening_price),
			prevClose: 0,
			volume: Number(d.units_traded_24H),
			quoteVolume: Number(d.acc_trade_value_24H),
			fetchedAt: new Date().toISOString(),
		}
	}

	async quotes(symbols: string[]): Promise<Quote[]> {
		return Promise.all(symbols.map(s => this.quote(s)))
	}

	async history(symbol: string, options: HistoryOptions): Promise<HistoryResult> {
		const interval = options.interval ?? '1d'
		const unit = mapIntervalToUnit(interval)
		const count = Math.min(mapRangeToCount(options.range ?? '1mo'), 200)

		const market = `KRW-${symbol.toUpperCase()}`
		const url = `${this.baseUrl}/v1/candles/${unit}?market=${market}&count=${count}`

		let json: unknown
		try {
			const response = await this.fetch(url)
			json = await response.json()
		} catch (cause) {
			throw new ProviderError('bithumb', `Failed to fetch history for ${symbol}: ${(cause as Error).message}`, {
				symbol,
				market: 'crypto',
				retryable: true,
				cause: cause as Error,
			})
		}

		if (!Array.isArray(json)) {
			const errorObj = json as { error?: { message?: string }; status?: string; message?: string }
			const errMsg = errorObj?.error?.message ?? errorObj?.message ?? `Unexpected response for ${symbol}`
			throw new ProviderError('bithumb', errMsg, {
				symbol,
				market: 'crypto',
				retryable: false,
			})
		}

		const candles = json as BithumbCandleResponse[]
		const reversed = [...candles].reverse()

		const bars: HistoryBar[] = reversed.map((c) => ({
			date: formatDateFromBithumb(c.candle_date_time_kst),
			open: Number(c.opening_price),
			high: Number(c.high_price),
			low: Number(c.low_price),
			close: Number(c.trade_price),
			volume: Number(c.candle_acc_trade_volume),
		}))

		return {
			symbol,
			market: 'crypto',
			provider: 'bithumb',
			interval,
			bars,
		}
	}

	async search(query: string): Promise<SearchResult[]> {
		const q = query.toLowerCase()
		const results: SearchResult[] = []

		for (const [symbol, info] of Object.entries(cryptoIds)) {
			if (
				symbol.toLowerCase().includes(q) ||
				info.name.toLowerCase().includes(q)
			) {
				results.push({
					symbol,
					name: info.name,
					market: 'crypto',
					exchange: 'bithumb',
					type: 'crypto',
				})
			}
		}

		return results
	}
}
