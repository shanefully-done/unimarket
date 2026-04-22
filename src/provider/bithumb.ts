import type { Quote, HistoryResult, SearchResult, Exchange, Currency, ProviderMeta } from '../types'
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

	async history(_symbol: string, _options: HistoryOptions): Promise<HistoryResult> {
		throw new ProviderError('bithumb', 'Bithumb candle API not yet implemented')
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
