import type { ResolvedTicker } from '../types.js'

const US_STOCK_RE = /^[A-Z]{1,5}(\.[A-Z])?$/

export function resolveUsStock(input: string): ResolvedTicker | null {
	if (!US_STOCK_RE.test(input)) return null

	return {
		input,
		symbol: input.replace(/\.[A-Z]$/, ''),
		market: 'stock:US',
		provider: 'yahoo',
		providerSymbol: input,
		explicit: false,
	}
}
