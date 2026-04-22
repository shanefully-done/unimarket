import type { Quote, HistoryResult, SearchResult, ProviderMeta } from '../types'
import type { MarketProvider, HistoryOptions } from './types'
import { ProviderError } from '../errors'

export class KrxProvider implements MarketProvider {
	readonly meta: ProviderMeta = {
		name: 'krx',
		supportedMarkets: ['stock:KR'],
		rateLimits: { maxConcurrent: 0, maxPerMinute: 0 },
	}

	async quote(): Promise<never> {
		throw new ProviderError('krx', 'KRX Data Marketplace adapter not yet implemented. Use Yahoo Finance for Korean stocks.')
	}

	async quotes(): Promise<never> {
		throw new ProviderError('krx', 'KRX Data Marketplace adapter not yet implemented. Use Yahoo Finance for Korean stocks.')
	}

	async history(): Promise<never> {
		throw new ProviderError('krx', 'KRX Data Marketplace adapter not yet implemented. Use Yahoo Finance for Korean stocks.')
	}

	async search(): Promise<never> {
		throw new ProviderError('krx', 'KRX Data Marketplace adapter not yet implemented. Use Yahoo Finance for Korean stocks.')
	}
}
