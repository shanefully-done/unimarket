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
		const apiSymbol = `${symbol.toUpperCase()}USDT`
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
		const entry = (cryptoIds as Record<string, { name: string }>)[symbol.toUpperCase()]

		return {
			canonical: `crypto:${exchange}:${symbol.toUpperCase()}`,
			symbol,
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

	async history(_symbol: string, _options: HistoryOptions): Promise<HistoryResult> {
		throw new ProviderError('binance', 'Binance klines API not yet implemented')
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
