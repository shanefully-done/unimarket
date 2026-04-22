export class MarketError extends Error {
	readonly provider?: string
	readonly market?: string
	readonly symbol?: string
	readonly retryable: boolean

	constructor(message: string, options?: {
		provider?: string
		market?: string
		symbol?: string
		retryable?: boolean
		cause?: Error
	}) {
		super(message, { cause: options?.cause })
		this.name = 'MarketError'
		this.provider = options?.provider
		this.market = options?.market
		this.symbol = options?.symbol
		this.retryable = options?.retryable ?? false
	}
}

export class ProviderError extends MarketError {
	constructor(provider: string, message: string, options?: {
		market?: string
		symbol?: string
		retryable?: boolean
		cause?: Error
	}) {
		super(message, { ...options, provider })
		this.name = 'ProviderError'
	}
}

export class ValidationError extends MarketError {
	constructor(message: string) {
		super(message, { retryable: false })
		this.name = 'ValidationError'
	}
}

export class NotFoundError extends MarketError {
	constructor(symbol: string, market?: string) {
		super(`Not found: ${symbol}`, { symbol, market, retryable: false })
		this.name = 'NotFoundError'
	}
}

export class ConfigError extends MarketError {
	constructor(message: string) {
		super(message, { retryable: false })
		this.name = 'ConfigError'
	}
}
