import { describe, it, expect } from 'vitest'
import { failover } from '../src/utils/failover.js'
import { ConfigError, ProviderError } from '../src/errors.js'

describe('failover', () => {
	it('returns result from first successful provider', async () => {
		const result = await failover([
			{ name: 'a', fn: async () => 'first' },
			{ name: 'b', fn: async () => 'second' },
		])
		expect(result).toBe('first')
	})

	it('skips failed provider and tries next', async () => {
		const result = await failover([
			{ name: 'a', fn: async () => { throw new Error('boom') } },
			{ name: 'b', fn: async () => 'second' },
		])
		expect(result).toBe('second')
	})

	it('throws last error when all providers fail', async () => {
		await expect(
			failover([
				{ name: 'a', fn: async () => { throw new Error('first') } },
				{ name: 'b', fn: async () => { throw new Error('second') } },
			]),
		).rejects.toThrow('second')
	})

	it('stops on non-retryable error when stopOnNonRetryable=true (default)', async () => {
		const err = new ProviderError('x', 'auth failed', { retryable: false })
		await expect(
			failover([
				{ name: 'a', fn: async () => { throw err } },
				{ name: 'b', fn: async () => 'should not reach' },
			]),
		).rejects.toThrow(err)
	})

	it('continues on retryable error even when stopOnNonRetryable=true', async () => {
		const retryableErr = new ProviderError('x', 'timeout', { retryable: true })
		const result = await failover([
			{ name: 'a', fn: async () => { throw retryableErr } },
			{ name: 'b', fn: async () => 'fallback' },
		])
		expect(result).toBe('fallback')
	})

	it('continues on non-retryable error when stopOnNonRetryable=false', async () => {
		const nonRetryableErr = new ProviderError('x', 'auth failed', { retryable: false })
		const result = await failover(
			[
				{ name: 'a', fn: async () => { throw nonRetryableErr } },
				{ name: 'b', fn: async () => 'fallback' },
			],
			{ stopOnNonRetryable: false },
		)
		expect(result).toBe('fallback')
	})

	it('throws ConfigError when fns array is empty', async () => {
		await expect(failover([])).rejects.toThrow(ConfigError)
		await expect(failover([])).rejects.toThrow('No providers available')
	})

	it('works with single provider (success)', async () => {
		const result = await failover([
			{ name: 'a', fn: async () => 'ok' },
		])
		expect(result).toBe('ok')
	})

	it('works with single provider (failure)', async () => {
		await expect(
			failover([
				{ name: 'a', fn: async () => { throw new Error('solo fail') } },
			]),
		).rejects.toThrow('solo fail')
	})
})
