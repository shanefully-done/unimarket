export interface Cache<T = unknown> {
	get(key: string, namespace?: string): Promise<T | undefined>
	set(key: string, value: T, namespace?: string): Promise<void>
	delete(key: string, namespace?: string): Promise<void>
	clear(namespace?: string): Promise<void>
	has(key: string, namespace?: string): Promise<boolean>
}
