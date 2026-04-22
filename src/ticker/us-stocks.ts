import type { ResolvedTicker } from '../types.js'

const US_STOCK_RE = /^[A-Z]{1,5}(\.[A-Z])?$/

export function resolveUsStock(input: string): ResolvedTicker | null {
	if (!US_STOCK_RE.test(input)) return null

	const symbol = input.replace(/\.[A-Z]$/, '')

	return {
		input,
		canonical: `stock:NYSE:${symbol}`,
		symbol,
		name: symbol,
		market: 'stock:US',
		exchange: 'NYSE',
		provider: 'yahoo',
		providerSymbol: input,
		providerIds: { yahoo: input },
		explicit: false,
	}
}
