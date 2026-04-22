import type { Quote, HistoryResult, SearchResult, ProviderMeta } from '../types'
import type { MarketProvider, HistoryOptions } from './types'
import { ProviderError } from '../errors'

export class CoinGeckoProvider implements MarketProvider {
	readonly meta: ProviderMeta = {
		name: 'coingecko',
		supportedMarkets: ['crypto'],
		rateLimits: { maxConcurrent: 0, maxPerMinute: 0 },
	}

	async quote(): Promise<never> {
		throw new ProviderError('coingecko', 'CoinGecko adapter not yet implemented. Use Bithumb or Binance for crypto.')
	}

	async quotes(): Promise<never> {
		throw new ProviderError('coingecko', 'CoinGecko adapter not yet implemented. Use Bithumb or Binance for crypto.')
	}

	async history(): Promise<never> {
		throw new ProviderError('coingecko', 'CoinGecko adapter not yet implemented. Use Bithumb or Binance for crypto.')
	}

	async search(): Promise<never> {
		throw new ProviderError('coingecko', 'CoinGecko adapter not yet implemented. Use Bithumb or Binance for crypto.')
	}
}
