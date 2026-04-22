import type {
	Market,
	MarketProviderId,
	ProviderConfig,
	ResolvedTicker,
	TickerMatch,
} from '../types.js'
import { DEFAULT_MARKET_PRIORITY, DEFAULT_PROVIDER_CONFIG } from '../types.js'
import { ValidationError } from '../errors.js'
import { resolveUsStock } from './us-stocks.js'
import { resolveKrStock } from './kr-stocks.js'
import { resolveCrypto } from './crypto.js'
import { detectCollision, resolveCollision } from './collision.js'

interface ResolvedConfig {
	usStocks: MarketProviderId
	krStocks: MarketProviderId
	crypto: MarketProviderId[]
	fallback: boolean
}

const EXPLICIT_PREFIX_RE = /^(stock:US|stock:KR|crypto):(.+)$/
const EXPLICIT_KR_RE = /^stock:KR:(.+)$/

export class TickerResolver {
	private config: ResolvedConfig

	constructor(config?: ProviderConfig) {
		const raw = config?.crypto
		const normalizedCrypto = Array.isArray(raw)
			? raw
			: raw
				? [raw]
				: [...DEFAULT_PROVIDER_CONFIG.crypto]

		this.config = {
			usStocks: config?.usStocks ?? DEFAULT_PROVIDER_CONFIG.usStocks,
			krStocks: config?.krStocks ?? DEFAULT_PROVIDER_CONFIG.krStocks,
			crypto: normalizedCrypto,
			fallback: config?.fallback ?? DEFAULT_PROVIDER_CONFIG.fallback,
		}
	}

	resolve(input: string, marketPriority?: Market[]): TickerMatch {
		const priority = marketPriority ?? DEFAULT_MARKET_PRIORITY

		// 1. Explicit market prefix
		const explicit = parseExplicitPrefix(input)
		if (explicit) {
			const resolved = resolveByMarket(explicit.symbol, explicit.market, this.config.crypto)
			if (resolved) {
				return {
					input,
					matches: [{ ...resolved, input, explicit: true }],
					hasCollision: false,
				}
			}
			throw new ValidationError(`Cannot resolve explicit ticker: ${input}`)
		}

		// 2. Collision detection
		if (detectCollision(input)) {
			const matches = resolveCollision(input, priority)
			return { input, matches, hasCollision: true }
		}

		// 3. Try resolvers in market priority order
		for (const market of priority) {
			const resolved = resolveByMarket(input, market, this.config.crypto)
			if (resolved) {
				return { input, matches: [resolved], hasCollision: false }
			}
		}

		// 4. No match
		throw new ValidationError(`Unrecognized ticker: ${input}`)
	}

	resolveAll(inputs: string[], marketPriority?: Market[]): TickerMatch[] {
		return inputs.map((input) => this.resolve(input, marketPriority))
	}
}

function parseExplicitPrefix(
	input: string,
): { market: Market; symbol: string } | null {
	const krMatch = EXPLICIT_KR_RE.exec(input)
	if (krMatch) return { market: 'stock:KR', symbol: krMatch[1] }

	const match = EXPLICIT_PREFIX_RE.exec(input)
	if (!match) return null

	const market = match[1] as Market
	const symbol = match[2]
	return { market, symbol }
}

function resolveByMarket(
	input: string,
	market: Market,
	cryptoProviders: MarketProviderId[],
): ResolvedTicker | null {
	switch (market) {
		case 'crypto':
			return resolveCrypto(input, cryptoProviders)
		case 'stock:US':
			return resolveUsStock(input.toUpperCase())
		case 'stock:KR':
			return resolveKrStock(input)
	}
}
