import type { Market, MarketProviderId, ResolvedTicker } from '../types.js'
import { DEFAULT_PROVIDER_CONFIG } from '../types.js'
import { resolveUsStock } from './us-stocks.js'
import { resolveKrStock } from './kr-stocks.js'
import { resolveCrypto } from './crypto.js'

export const COLLISION_SYMBOLS = new Set([
	'SOL',
	'DOGE',
	'MATIC',
	'CHZ',
	'KEY',
	'SCT',
	'PLC',
	'NEIRO',
	'CMT',
	'LUNA',
])

export function detectCollision(input: string): boolean {
	return COLLISION_SYMBOLS.has(input.toUpperCase())
}

export function resolveCollision(
	input: string,
	marketPriority: Market[] = ['crypto', 'stock:US', 'stock:KR'],
): ResolvedTicker[] {
	if (!detectCollision(input)) return []

	const matches: ResolvedTicker[] = []

	for (const market of marketPriority) {
		const resolved = resolveByMarket(input, market)
		if (resolved) matches.push(resolved)
	}

	return matches
}

function resolveByMarket(
	input: string,
	market: Market,
): ResolvedTicker | null {
	switch (market) {
		case 'crypto':
			return resolveCrypto(input, DEFAULT_PROVIDER_CONFIG.crypto)
		case 'stock:US':
			return resolveUsStock(input.toUpperCase())
		case 'stock:KR':
			return resolveKrStock(input)
	}
}
