import type { Cache } from './types.js'

export class NullCache implements Cache {
	async get(): Promise<undefined> {
		return undefined
	}
	async set(): Promise<void> {}
	async delete(): Promise<void> {}
	async clear(): Promise<void> {}
	async has(): Promise<boolean> {
		return false
	}
}
