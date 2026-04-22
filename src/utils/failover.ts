import { ConfigError } from '../errors.js'

export interface FailoverOptions {
	/** Stop trying remaining providers on non-retryable errors (default: true) */
	stopOnNonRetryable?: boolean
}

/**
 * Try each provider function in order. Return first success.
 * If all fail, throw the last error.
 */
export async function failover<T>(
	fns: Array<{ name: string; fn: () => Promise<T> }>,
	options?: FailoverOptions,
): Promise<T> {
	if (fns.length === 0) {
		throw new ConfigError('No providers available')
	}

	const stopOnNonRetryable = options?.stopOnNonRetryable !== false
	let lastError: Error = new Error('No attempts made')

	for (const { fn } of fns) {
		try {
			return await fn()
		} catch (error) {
			lastError = error instanceof Error ? error : new Error(String(error))

			if (stopOnNonRetryable && 'retryable' in lastError) {
				if ((lastError as { retryable: boolean }).retryable === false) {
					throw lastError
				}
			}
		}
	}

	throw lastError
}
