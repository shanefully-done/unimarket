import type { Exchange, MarketProviderId, ResolvedTicker } from '../types.js'
import cryptoIds from '../data/crypto-ids.json'

type CryptoEntry = {
	name: string
	bithumb: string | null
	binance: string
	coingecko: string
}
const cryptoMap = cryptoIds as Record<string, CryptoEntry>

const CRYPTO_PROVIDER_FIELDS: Record<string, keyof CryptoEntry> = {
	bithumb: 'bithumb',
	binance: 'binance',
	coingecko: 'coingecko',
}

const CRYPTO_PROVIDER_EXCHANGE: Record<string, Exchange> = {
	bithumb: 'BITHUMB',
	binance: 'BINANCE',
	coingecko: 'COINGECKO',
}

export function resolveCrypto(
	input: string,
	providers: MarketProviderId[],
): ResolvedTicker | null {
	const symbol = input.toUpperCase()
	const entry = cryptoMap[symbol]
	if (!entry) return null

	// Build providerIds for all available providers
	const providerIds: Record<string, string> = {}
	for (const [provider, field] of Object.entries(CRYPTO_PROVIDER_FIELDS)) {
		const value = entry[field]
		if (value != null) {
			providerIds[provider] = value
		}
	}

	// Find the first available provider for the primary resolution
	for (const provider of providers) {
		const field = CRYPTO_PROVIDER_FIELDS[provider]
		if (!field) continue
		const value = entry[field]
		if (value != null) {
			const exchange = CRYPTO_PROVIDER_EXCHANGE[provider] ?? 'BITHUMB'
			return {
				input,
				canonical: `crypto:${exchange}:${symbol}`,
				symbol,
				name: entry.name,
				market: 'crypto',
				exchange,
				provider,
				providerSymbol: value,
				providerIds,
				explicit: false,
			}
		}
	}

	return null
}
