import type { MarketProviderId, ResolvedTicker } from '../types.js'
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

export function resolveCrypto(
	input: string,
	providers: MarketProviderId[],
): ResolvedTicker | null {
	const symbol = input.toUpperCase()
	const entry = cryptoMap[symbol]
	if (!entry) return null

	for (const provider of providers) {
		const field = CRYPTO_PROVIDER_FIELDS[provider]
		if (!field) continue
		const value = entry[field]
		if (value != null) {
			return {
				input,
				symbol,
				market: 'crypto',
				provider,
				providerSymbol: value,
				explicit: false,
			}
		}
	}

	return null
}
