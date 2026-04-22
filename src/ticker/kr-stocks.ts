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

	return {
		input,
		symbol: input,
		market: 'stock:KR',
		provider: 'yahoo-kr',
		providerSymbol: input + suffix,
		explicit: false,
	}
}
