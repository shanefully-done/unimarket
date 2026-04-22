import { describe, it, expect } from 'vitest'
import {
	MarketError,
	ProviderError,
	ValidationError,
	NotFoundError,
	ConfigError,
} from '../src/errors.js'

describe('MarketError', () => {
	it('sets message and defaults', () => {
		const err = new MarketError('something went wrong')
		expect(err.message).toBe('something went wrong')
		expect(err.name).toBe('MarketError')
		expect(err.provider).toBeUndefined()
		expect(err.market).toBeUndefined()
		expect(err.symbol).toBeUndefined()
		expect(err.retryable).toBe(false)
		expect(err.cause).toBeUndefined()
	})

	it('accepts all options', () => {
		const cause = new Error('root cause')
		const err = new MarketError('fail', {
			provider: 'yahoo',
			market: 'stock:US',
			symbol: 'AAPL',
			retryable: true,
			cause,
		})
		expect(err.message).toBe('fail')
		expect(err.provider).toBe('yahoo')
		expect(err.market).toBe('stock:US')
		expect(err.symbol).toBe('AAPL')
		expect(err.retryable).toBe(true)
		expect(err.cause).toBe(cause)
	})

	it('is instanceof Error', () => {
		const err = new MarketError('test')
		expect(err).toBeInstanceOf(Error)
		expect(err).toBeInstanceOf(MarketError)
	})

	it('allows partial options', () => {
		const err = new MarketError('partial', { symbol: 'TSLA' })
		expect(err.symbol).toBe('TSLA')
		expect(err.provider).toBeUndefined()
		expect(err.retryable).toBe(false)
	})
})

describe('ProviderError', () => {
	it('inherits from MarketError', () => {
		const err = new ProviderError('yahoo', 'rate limited')
		expect(err).toBeInstanceOf(MarketError)
		expect(err).toBeInstanceOf(ProviderError)
		expect(err).toBeInstanceOf(Error)
	})

	it('auto-sets provider', () => {
		const err = new ProviderError('bithumb', 'timeout')
		expect(err.provider).toBe('bithumb')
		expect(err.message).toBe('timeout')
		expect(err.name).toBe('ProviderError')
	})

	it('passes through options', () => {
		const cause = new Error('socket hang up')
		const err = new ProviderError('binance', 'network error', {
			market: 'crypto',
			symbol: 'BTC/KRW',
			retryable: true,
			cause,
		})
		expect(err.market).toBe('crypto')
		expect(err.symbol).toBe('BTC/KRW')
		expect(err.retryable).toBe(true)
		expect(err.cause).toBe(cause)
	})

	it('defaults retryable to false', () => {
		const err = new ProviderError('yahoo', 'bad request')
		expect(err.retryable).toBe(false)
	})
})

describe('ValidationError', () => {
	it('is instanceof MarketError', () => {
		const err = new ValidationError('invalid symbol')
		expect(err).toBeInstanceOf(MarketError)
		expect(err).toBeInstanceOf(ValidationError)
	})

	it('always has retryable=false', () => {
		const err = new ValidationError('bad input')
		expect(err.retryable).toBe(false)
	})

	it('sets name and message', () => {
		const err = new ValidationError('missing market')
		expect(err.name).toBe('ValidationError')
		expect(err.message).toBe('missing market')
	})
})

describe('NotFoundError', () => {
	it('is instanceof MarketError', () => {
		const err = new NotFoundError('AAPL')
		expect(err).toBeInstanceOf(MarketError)
		expect(err).toBeInstanceOf(NotFoundError)
	})

	it('auto-sets symbol and message', () => {
		const err = new NotFoundError('INVALID')
		expect(err.symbol).toBe('INVALID')
		expect(err.message).toBe('Not found: INVALID')
	})

	it('accepts optional market', () => {
		const err = new NotFoundError('005930.KS', 'stock:KR')
		expect(err.symbol).toBe('005930.KS')
		expect(err.market).toBe('stock:KR')
	})

	it('always has retryable=false', () => {
		const err = new NotFoundError('XYZ')
		expect(err.retryable).toBe(false)
	})

	it('sets name', () => {
		const err = new NotFoundError('AAPL')
		expect(err.name).toBe('NotFoundError')
	})
})

describe('ConfigError', () => {
	it('is instanceof MarketError', () => {
		const err = new ConfigError('bad config')
		expect(err).toBeInstanceOf(MarketError)
		expect(err).toBeInstanceOf(ConfigError)
	})

	it('always has retryable=false', () => {
		const err = new ConfigError('missing provider')
		expect(err.retryable).toBe(false)
	})

	it('sets name and message', () => {
		const err = new ConfigError('invalid market priority')
		expect(err.name).toBe('ConfigError')
		expect(err.message).toBe('invalid market priority')
	})
})

describe('instanceof hierarchy', () => {
	it('ProviderError is instanceof MarketError', () => {
		const err = new ProviderError('yahoo', 'test')
		expect(err instanceof MarketError).toBe(true)
	})

	it('ValidationError is instanceof MarketError', () => {
		const err = new ValidationError('test')
		expect(err instanceof MarketError).toBe(true)
	})

	it('NotFoundError is instanceof MarketError', () => {
		const err = new NotFoundError('TEST')
		expect(err instanceof MarketError).toBe(true)
	})

	it('ConfigError is instanceof MarketError', () => {
		const err = new ConfigError('test')
		expect(err instanceof MarketError).toBe(true)
	})

	it('MarketError is not instanceof ProviderError', () => {
		const err = new MarketError('base')
		expect(err instanceof ProviderError).toBe(false)
	})

	it('ProviderError is not instanceof ValidationError', () => {
		const err = new ProviderError('yahoo', 'test')
		expect(err instanceof ValidationError).toBe(false)
	})
})
