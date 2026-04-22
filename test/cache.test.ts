import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { MemoryCache } from '../src/cache/memory.js'
import { NullCache } from '../src/cache/null.js'
import { createCache } from '../src/cache/index.js'

describe('MemoryCache', () => {
	describe('set/get', () => {
		it('stores and retrieves values', async () => {
			const cache = new MemoryCache({ defaultTtl: 60_000 })
			await cache.set('key1', 'value1')
			const result = await cache.get('key1')
			expect(result).toBe('value1')
		})
	})

	describe('TTL expiry', () => {
		beforeEach(() => {
			vi.useFakeTimers()
		})
		afterEach(() => {
			vi.useRealTimers()
		})

		it('returns undefined after TTL expires', async () => {
			const cache = new MemoryCache({ defaultTtl: 1000 })
			await cache.set('key1', 'value1')
			vi.advanceTimersByTime(1001)
			const result = await cache.get('key1')
			expect(result).toBeUndefined()
		})

		it('returns value before TTL expires', async () => {
			const cache = new MemoryCache({ defaultTtl: 1000 })
			await cache.set('key1', 'value1')
			vi.advanceTimersByTime(500)
			const result = await cache.get('key1')
			expect(result).toBe('value1')
		})
	})

	describe('LRU eviction', () => {
		it('evicts oldest entry when maxSize is reached', async () => {
			const cache = new MemoryCache({ maxSize: 3, defaultTtl: 60_000 })
			await cache.set('a', 1)
			await cache.set('b', 2)
			await cache.set('c', 3)
			await cache.set('d', 4)
			expect(await cache.get('a')).toBeUndefined()
			expect(await cache.get('b')).toBe(2)
			expect(await cache.get('c')).toBe(3)
			expect(await cache.get('d')).toBe(4)
		})
	})

	describe('delete', () => {
		it('removes entry, get returns undefined', async () => {
			const cache = new MemoryCache({ defaultTtl: 60_000 })
			await cache.set('key1', 'value1')
			await cache.delete('key1')
			expect(await cache.get('key1')).toBeUndefined()
		})
	})

	describe('clear', () => {
		it('removes all entries', async () => {
			const cache = new MemoryCache({ defaultTtl: 60_000 })
			await cache.set('a', 1)
			await cache.set('b', 2)
			await cache.set('c', 3)
			await cache.clear()
			expect(await cache.get('a')).toBeUndefined()
			expect(await cache.get('b')).toBeUndefined()
			expect(await cache.get('c')).toBeUndefined()
		})

		it('only clears entries for the given namespace', async () => {
			const cache = new MemoryCache({ defaultTtl: 60_000 })
			await cache.set('k1', 'v1', 'ns1')
			await cache.set('k2', 'v2', 'ns1')
			await cache.set('k3', 'v3', 'ns2')
			await cache.clear('ns1')
			expect(await cache.get('k1', 'ns1')).toBeUndefined()
			expect(await cache.get('k2', 'ns1')).toBeUndefined()
			expect(await cache.get('k3', 'ns2')).toBe('v3')
		})
	})

	describe('has', () => {
		it('returns true for existing and false for expired', async () => {
			vi.useFakeTimers()
			const cache = new MemoryCache({ defaultTtl: 1000 })
			await cache.set('key1', 'value1')
			expect(await cache.has('key1')).toBe(true)
			vi.advanceTimersByTime(1001)
			expect(await cache.has('key1')).toBe(false)
			vi.useRealTimers()
		})
	})

	describe('namespace isolation', () => {
		it('different namespaces are independent', async () => {
			const cache = new MemoryCache({ defaultTtl: 60_000 })
			await cache.set('key1', 'ns1-value', 'ns1')
			await cache.set('key1', 'ns2-value', 'ns2')
			expect(await cache.get('key1', 'ns1')).toBe('ns1-value')
			expect(await cache.get('key1', 'ns2')).toBe('ns2-value')
		})
	})
})

describe('NullCache', () => {
	it('all operations return undefined/false, no errors', async () => {
		const cache = new NullCache()
		expect(await cache.get('key')).toBeUndefined()
		expect(await cache.has('key')).toBe(false)
	})

	it('set does not throw', async () => {
		const cache = new NullCache()
		await expect(cache.set('key', 'value')).resolves.toBeUndefined()
		await expect(cache.delete('key')).resolves.toBeUndefined()
		await expect(cache.clear()).resolves.toBeUndefined()
	})
})

describe('createCache factory', () => {
	it('creates MemoryCache for "memory" string', () => {
		const cache = createCache('memory')
		expect(cache).toBeInstanceOf(MemoryCache)
	})

	it('creates NullCache for "none" string', () => {
		const cache = createCache('none')
		expect(cache).toBeInstanceOf(NullCache)
	})

	it('creates MemoryCache for { type: "memory" } config', () => {
		const cache = createCache({ type: 'memory' })
		expect(cache).toBeInstanceOf(MemoryCache)
	})

	it('creates NullCache for { type: "none" } config', () => {
		const cache = createCache({ type: 'none' })
		expect(cache).toBeInstanceOf(NullCache)
	})

	it('creates MemoryCache when no config provided', () => {
		const cache = createCache()
		expect(cache).toBeInstanceOf(MemoryCache)
	})
})
