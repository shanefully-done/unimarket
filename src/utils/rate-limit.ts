import type { ProviderRateLimit } from '../types'

declare const setTimeout: (cb: () => void, ms: number) => unknown

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => { setTimeout(resolve, ms) })
}

export class RateLimiter {
	private maxConcurrent: number
	private maxPerMinute: number
	private activeCount = 0
	private waitQueue: Array<() => void> = []
	private timestamps: number[] = []

	constructor(options: { maxConcurrent: number; maxPerMinute: number }) {
		this.maxConcurrent = options.maxConcurrent
		this.maxPerMinute = options.maxPerMinute
	}

	private pruneTimestamps(): void {
		const cutoff = Date.now() - 60_000
		while (this.timestamps.length > 0 && this.timestamps[0] < cutoff) {
			this.timestamps.shift()
		}
	}

	private waitForSlot(): Promise<void> {
		if (this.activeCount < this.maxConcurrent) {
			this.activeCount++
			return Promise.resolve()
		}

		return new Promise<void>((resolve) => {
			this.waitQueue.push(resolve)
		})
	}

	private waitForRateLimit(): Promise<void> {
		this.pruneTimestamps()

		if (this.timestamps.length < this.maxPerMinute) {
			return Promise.resolve()
		}

		const oldestInWindow = this.timestamps[0]
		const waitTime = oldestInWindow + 60_000 - Date.now()

		if (waitTime <= 0) {
			return Promise.resolve()
		}

		return sleep(waitTime)
	}

	private releaseSlot(): void {
		if (this.waitQueue.length > 0) {
			const next = this.waitQueue.shift()
			if (next) {
				next()
				return
			}
		}
		this.activeCount--
	}

	async acquire(): Promise<void> {
		await this.waitForRateLimit()
		this.timestamps.push(Date.now())
		await this.waitForSlot()
	}

	release(): void {
		this.releaseSlot()
	}

	async wrap<T>(fn: () => Promise<T>): Promise<T> {
		await this.acquire()
		try {
			return await fn()
		} finally {
			this.release()
		}
	}
}

export class ConcurrencyPool {
	private maxConcurrent: number
	private running = 0
	private waitQueue: Array<() => void> = []

	constructor(maxConcurrent: number) {
		this.maxConcurrent = maxConcurrent
	}

	private wait(): Promise<void> {
		if (this.running < this.maxConcurrent) {
			this.running++
			return Promise.resolve()
		}

		return new Promise<void>((resolve) => {
			this.waitQueue.push(resolve)
		})
	}

	private done(): void {
		if (this.waitQueue.length > 0) {
			const next = this.waitQueue.shift()
			if (next) {
				next()
				return
			}
		}
		this.running--
	}

	async run<T>(fn: () => Promise<T>): Promise<T> {
		await this.wait()
		try {
			return await fn()
		} finally {
			this.done()
		}
	}
}

export const PROVIDER_RATE_LIMITS: Record<string, ProviderRateLimit> = {
	yahoo: { maxConcurrent: 3, maxPerMinute: 30 },
	bithumb: { maxConcurrent: 10, maxPerMinute: 9000 },
	binance: { maxConcurrent: 10, maxPerMinute: 3000 },
	krx: { maxConcurrent: 0, maxPerMinute: 0 },
	coingecko: { maxConcurrent: 0, maxPerMinute: 0 },
}
