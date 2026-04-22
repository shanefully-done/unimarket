import type { Market, MarketProviderId, ProviderConfig, ResolvedTicker } from '../types'
import { DEFAULT_PROVIDER_CONFIG } from '../types'
import type { MarketProvider } from '../provider/types'
import { YahooProvider } from '../provider/yahoo'
import { BithumbProvider } from '../provider/bithumb'
import { BinanceProvider } from '../provider/binance'
import { KrxProvider } from '../provider/krx'
import { CoinGeckoProvider } from '../provider/coingecko'
import { ConfigError } from '../errors'

interface ResolvedConfig {
	usStocks: MarketProviderId
	krStocks: MarketProviderId
	crypto: MarketProviderId[]
	fallback: boolean
}

function resolveConfig(config?: ProviderConfig): ResolvedConfig {
	return {
		usStocks: config?.usStocks ?? DEFAULT_PROVIDER_CONFIG.usStocks,
		krStocks: config?.krStocks ?? DEFAULT_PROVIDER_CONFIG.krStocks,
		crypto: config?.crypto
			? Array.isArray(config.crypto) ? config.crypto : [config.crypto]
			: DEFAULT_PROVIDER_CONFIG.crypto,
		fallback: config?.fallback ?? DEFAULT_PROVIDER_CONFIG.fallback,
	}
}

const STOCK_US_FALLBACK: MarketProviderId = 'krx'
const STOCK_KR_FALLBACK: MarketProviderId = 'krx'
const CRYPTO_FALLBACK: MarketProviderId = 'coingecko'

export class Router {
	private providers: Map<MarketProviderId, MarketProvider>
	private config: ResolvedConfig

	constructor(config?: ProviderConfig) {
		this.config = resolveConfig(config)

		const providers = new Map<MarketProviderId, MarketProvider>()
		providers.set('yahoo', new YahooProvider('US'))
		providers.set('yahoo-kr', new YahooProvider('KR'))
		providers.set('bithumb', new BithumbProvider())
		providers.set('binance', new BinanceProvider())
		providers.set('krx', new KrxProvider())
		providers.set('coingecko', new CoinGeckoProvider())
		this.providers = providers
	}

	getProvider(id: MarketProviderId): MarketProvider | undefined {
		return this.providers.get(id)
	}

	resolveProvider(ticker: ResolvedTicker): MarketProvider {
		const provider = this.providers.get(ticker.provider)
		if (!provider) {
			throw new ConfigError(
				`No provider found for "${ticker.provider}" (ticker: ${ticker.symbol})`,
			)
		}
		return provider
	}

	resolveProviders(market: Market): MarketProvider[] {
		const ids = this.getProviderIdsForMarket(market)
		const seen = new Set<MarketProviderId>()
		const result: MarketProvider[] = []

		for (const id of ids) {
			if (seen.has(id)) continue
			seen.add(id)
			const provider = this.providers.get(id)
			if (provider) result.push(provider)
		}

		return result
	}

	private getProviderIdsForMarket(market: Market): MarketProviderId[] {
		switch (market) {
			case 'stock:US': {
				const primary = this.config.usStocks
				return this.config.fallback && primary !== STOCK_US_FALLBACK
					? [primary, STOCK_US_FALLBACK]
					: [primary]
			}
			case 'stock:KR': {
				const primary = this.config.krStocks
				return this.config.fallback && primary !== STOCK_KR_FALLBACK
					? [primary, STOCK_KR_FALLBACK]
					: [primary]
			}
			case 'crypto': {
				const primary = this.config.crypto
				if (!this.config.fallback) return primary
				if (primary.includes(CRYPTO_FALLBACK)) return primary
				return [...primary, CRYPTO_FALLBACK]
			}
		}
	}
}
