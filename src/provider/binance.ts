import type { Quote, HistoryResult, SearchResult, Exchange, Currency, ProviderMeta } from '../types'
import type { MarketProvider, HistoryOptions } from './types'
import { ProviderError } from '../errors'
import cryptoIds from '../data/crypto-ids.json'

interface BinanceTickerResponse {
	symbol?: string
	lastPrice?: string
	priceChange?: string
	priceChangePercent?: string
	openPrice?: string
	highPrice?: string
	lowPrice?: string
	volume?: string
	quoteVolume?: string
	closeTime?: number
	code?: number
	msg?: string
}

export class BinanceProvider implements MarketProvider {
	private baseUrl = 'https://api.binance.com'

	readonly meta: ProviderMeta = {
		name: 'binance',
		supportedMarkets: ['crypto'],
		rateLimits: { maxConcurrent: 10, maxPerMinute: 3000 },
	}

	private fetch = (globalThis as unknown as { fetch(input: string): Promise<{ ok: boolean; status: number; json(): Promise<unknown> }> }).fetch

	async quote(symbol: string): Promise<Quote> {
		const base = normalizeBaseSymbol(symbol)
		const apiSymbol = `${base}USDT`
		const url = `${this.baseUrl}/api/v3/ticker/24hr?symbol=${apiSymbol}`

		let json: BinanceTickerResponse
		try {
			const response = await this.fetch(url)
			if (!response.ok) {
				const body = await response.json() as BinanceTickerResponse
				throw new ProviderError('binance', body.msg ?? `HTTP ${response.status} for ${symbol}`, {
					retryable: response.status >= 500,
				})
			}
			json = await response.json() as BinanceTickerResponse
		} catch (cause) {
			if (cause instanceof ProviderError) throw cause
			throw new ProviderError('binance', `Failed to fetch ${symbol}: ${(cause as Error).message}`, {
				retryable: true,
				cause: cause as Error,
			})
		}

		if (json.code !== undefined) {
			throw new ProviderError('binance', json.msg ?? `API error ${json.code} for ${symbol}`)
		}

		const exchange: Exchange = 'BINANCE'
		const currency: Currency = 'USDT'
		const entry = (cryptoIds as Record<string, { name: string }>)[base]

		return {
			canonical: `crypto:${exchange}:${base}`,
			symbol: base,
			name: entry?.name ?? symbol,
			market: 'crypto',
			exchange,
			currency,
			provider: 'binance',
			price: Number(json.lastPrice),
			change: Number(json.priceChange),
			changePercent: Number(json.priceChangePercent),
			high24h: Number(json.highPrice),
			low24h: Number(json.lowPrice),
			open: Number(json.openPrice),
			prevClose: 0,
			volume: Number(json.volume),
			quoteVolume: Number(json.quoteVolume),
			fetchedAt: new Date().toISOString(),
		}
	}

	async quotes(symbols: string[]): Promise<Quote[]> {
		return Promise.all(symbols.map(s => this.quote(s)))
	}

	async history(symbol: string, options: HistoryOptions): Promise<HistoryResult> {
		const interval = options.interval ?? '1d'
		const binanceInterval = mapInterval(interval)
		const limit = Math.min(mapRangeToLimit(options.range ?? '1mo'), 1000)

		const base = normalizeBaseSymbol(symbol)
		const apiSymbol = `${base}USDT`
		const url = `${this.baseUrl}/api/v3/klines?symbol=${apiSymbol}&interval=${binanceInterval}&limit=${limit}`

		let json: unknown
		try {
			const response = await this.fetch(url)
			if (!response.ok) {
				const body = await response.json() as { code?: number; msg?: string }
				throw new ProviderError('binance', body.msg ?? `HTTP ${response.status} for ${symbol}`, {
					symbol,
					market: 'crypto',
					retryable: response.status >= 500,
				})
			}
			json = await response.json()
		} catch (cause) {
			if (cause instanceof ProviderError) throw cause
			throw new ProviderError('binance', `Failed to fetch history for ${symbol}: ${(cause as Error).message}`, {
				symbol,
				market: 'crypto',
				retryable: true,
				cause: cause as Error,
			})
		}

		const klines = Array.isArray(json) ? json as unknown[][] : []
		const bars = klines.map((k) => ({
			date: new Date(k[0] as number).toISOString().split('T')[0],
			open: Number(k[1]),
			high: Number(k[2]),
			low: Number(k[3]),
			close: Number(k[4]),
			volume: Number(k[5]),
		}))

		return {
			symbol: base,
			market: 'crypto',
			provider: 'binance',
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
					exchange: 'binance',
					type: 'crypto',
				})
			}
		}

		return results
	}
}

function normalizeBaseSymbol(symbol: string): string {
	const upper = symbol.toUpperCase()
	return upper.endsWith('USDT') ? upper.slice(0, -4) : upper
}

function mapInterval(interval: string): string {
	const map: Record<string, string> = {
		'1m': '1m',
		'5m': '5m',
		'15m': '15m',
		'30m': '30m',
		'1h': '1h',
		'1d': '1d',
		'1wk': '1w',
		'1mo': '1M',
	}
	return map[interval] ?? '1d'
}

function mapRangeToLimit(range: string): number {
	const map: Record<string, number> = {
		'1d': 1,
		'5d': 5,
		'1mo': 30,
		'3mo': 90,
		'6mo': 180,
		'1y': 365,
		'5y': 500,
		'max': 1000,
	}
	return map[range] ?? 30
}
