import type { ResolvedTicker } from '../types.js'
import krTickers from '../data/kr-tickers.json'

const KR_CODE_RE = /^\d{6}$/

type KrEntry = { name: string; market: 'KOSPI' | 'KOSDAQ'; nameEn: string }
const tickers = krTickers as Record<string, KrEntry>

export function resolveKrStock(input: string): ResolvedTicker | null {
	if (!KR_CODE_RE.test(input)) return null

	const entry = tickers[input]
	if (!entry) return null

	const suffix = entry.market === 'KOSPI' ? '.KS' : '.KQ'
	const yahooSymbol = input + suffix

	return {
		input,
		canonical: `stock:KRX:${input}`,
		symbol: input,
		name: entry.name,
		nameEn: entry.nameEn,
		market: 'stock:KR',
		exchange: 'KRX',
		provider: 'yahoo-kr',
		providerSymbol: yahooSymbol,
		providerIds: { 'yahoo-kr': yahooSymbol },
		explicit: false,
	}
}
