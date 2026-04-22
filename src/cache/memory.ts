import type { Cache } from './types.js'
import { DEFAULT_CACHE_TTL } from '../types.js'

interface CacheEntry<T> {
	value: T
	expiresAt: number
}

export class MemoryCache implements Cache {
	private store: Map<string, CacheEntry<unknown>>
	private maxSize: number
	private defaultTtl: number

	constructor(options?: { maxSize?: number; defaultTtl?: number }) {
		this.store = new Map()
		this.maxSize = options?.maxSize ?? 1000
		this.defaultTtl = options?.defaultTtl ?? 60_000
	}

	private resolveKey(key: string, namespace?: string): string {
		return namespace ? `${namespace}:${key}` : key
	}

	private getTtl(namespace?: string): number {
		if (!namespace) return this.defaultTtl
		const nsTtl = DEFAULT_CACHE_TTL[namespace as keyof typeof DEFAULT_CACHE_TTL]
		return nsTtl ?? this.defaultTtl
	}

	private isExpired(entry: CacheEntry<unknown>): boolean {
		return Date.now() >= entry.expiresAt
	}

	async get<T>(key: string, namespace?: string): Promise<T | undefined> {
		const fullKey = this.resolveKey(key, namespace)
		const entry = this.store.get(fullKey)
		if (!entry) return undefined
		if (this.isExpired(entry)) {
			this.store.delete(fullKey)
			return undefined
		}
		this.store.delete(fullKey)
		this.store.set(fullKey, entry)
		return entry.value as T
	}

	async set<T>(key: string, value: T, namespace?: string, ttl?: number): Promise<void> {
		const fullKey = this.resolveKey(key, namespace)
		if (this.store.has(fullKey)) {
			this.store.delete(fullKey)
		} else if (this.store.size >= this.maxSize) {
			const firstKey = this.store.keys().next().value
			if (firstKey !== undefined) {
				this.store.delete(firstKey)
			}
		}
		const effectiveTtl = ttl ?? this.getTtl(namespace)
		this.store.set(fullKey, {
			value,
			expiresAt: Date.now() + effectiveTtl,
		})
	}

	async delete(key: string, namespace?: string): Promise<void> {
		this.store.delete(this.resolveKey(key, namespace))
	}

	async clear(namespace?: string): Promise<void> {
		if (!namespace) {
			this.store.clear()
			return
		}
		const prefix = `${namespace}:`
		for (const key of this.store.keys()) {
			if (key.startsWith(prefix)) {
				this.store.delete(key)
			}
		}
	}

	async has(key: string, namespace?: string): Promise<boolean> {
		const fullKey = this.resolveKey(key, namespace)
		const entry = this.store.get(fullKey)
		if (!entry) return false
		if (this.isExpired(entry)) {
			this.store.delete(fullKey)
			return false
		}
		return true
	}
}
