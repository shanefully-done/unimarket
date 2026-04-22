import type { CacheConfig } from '../types.js'
import { MemoryCache } from './memory.js'
import { NullCache } from './null.js'
import type { Cache } from './types.js'
export type { Cache }

export function createCache(config?: CacheConfig | 'memory' | 'none'): Cache {
	if (!config || config === 'memory' || (typeof config === 'object' && config.type === 'memory')) {
		return new MemoryCache({
			maxSize: typeof config === 'object' ? config.maxSize : undefined,
		})
	}
	return new NullCache()
}
