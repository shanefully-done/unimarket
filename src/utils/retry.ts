import { ValidationError, ConfigError } from '../errors'

declare const setTimeout: (cb: () => void, ms: number) => unknown

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => { setTimeout(resolve, ms) })
}

export interface RetryOptions {
	maxAttempts: number
	baseDelay: number
	maxDelay: number
	shouldRetry?: (error: Error) => boolean
}

const DEFAULT_RETRY_OPTIONS: RetryOptions = {
	maxAttempts: 3,
	baseDelay: 1000,
	maxDelay: 10000,
}

const RETRYABLE_CODES = ['ETIMEDOUT', 'ECONNRESET', 'ECONNREFUSED', 'EPIPE']
const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504])

function defaultShouldRetry(error: Error): boolean {
	if (error instanceof ValidationError || error instanceof ConfigError) {
		return false
	}

	if ('retryable' in error) {
		return (error as { retryable: unknown }).retryable === true
	}

	if ('code' in error && RETRYABLE_CODES.includes((error as { code: string }).code)) {
		return true
	}

	if ('status' in error || 'statusCode' in error) {
		const status = (error as { status?: number; statusCode?: number }).status
			?? (error as { statusCode?: number }).statusCode
		if (typeof status === 'number') {
			return RETRYABLE_STATUS.has(status)
		}
	}

	if ('response' in error) {
		const resp = (error as { response?: { status?: number } }).response
		if (resp && typeof resp.status === 'number') {
			return RETRYABLE_STATUS.has(resp.status)
		}
	}

	return false
}

function calculateDelay(attempt: number, baseDelay: number, maxDelay: number): number {
	const exponential = baseDelay * Math.pow(2, attempt)
	const capped = Math.min(exponential, maxDelay)
	const jitter = Math.random() * 200
	return capped + jitter
}

export async function withRetry<T>(
	fn: () => Promise<T>,
	options?: Partial<RetryOptions>,
): Promise<T> {
	const opts = { ...DEFAULT_RETRY_OPTIONS, ...options }
	const shouldRetry = opts.shouldRetry ?? defaultShouldRetry

	let lastError: Error = new Error('No attempts made')

	for (let attempt = 0; attempt < opts.maxAttempts; attempt++) {
		try {
			return await fn()
		} catch (error) {
			lastError = error instanceof Error ? error : new Error(String(error))

			if (attempt === opts.maxAttempts - 1 || !shouldRetry(lastError)) {
				throw lastError
			}

			const delay = calculateDelay(attempt, opts.baseDelay, opts.maxDelay)
			await sleep(delay)
		}
	}

	throw lastError
}
