import { describe, it, expect } from 'vitest'
import { COLLISION_SYMBOLS, detectCollision, resolveCollision } from '../src/ticker/collision.js'

describe('detectCollision', () => {
	it('detects SOL as collision', () => {
		expect(detectCollision('SOL')).toBe(true)
	})

	it('detects KEY as collision', () => {
		expect(detectCollision('KEY')).toBe(true)
	})

	it('detects DOGE as collision', () => {
		expect(detectCollision('DOGE')).toBe(true)
	})

	it('detects MATIC as collision', () => {
		expect(detectCollision('MATIC')).toBe(true)
	})

	it('detects CHZ as collision', () => {
		expect(detectCollision('CHZ')).toBe(true)
	})

	it('does not flag AAPL as collision', () => {
		expect(detectCollision('AAPL')).toBe(false)
	})

	it('is case-insensitive (sol → SOL)', () => {
		expect(detectCollision('sol')).toBe(true)
		expect(detectCollision('Sol')).toBe(true)
	})

	it('all COLLISION_SYMBOLS are detected', () => {
		for (const sym of COLLISION_SYMBOLS) {
			expect(detectCollision(sym)).toBe(true)
		}
	})

	it('non-collision symbol returns empty array from resolveCollision', () => {
		const matches = resolveCollision('AAPL')
		expect(matches).toHaveLength(0)
	})
})

describe('resolveCollision', () => {
	it('returns ordered matches for SOL', () => {
		const matches = resolveCollision('SOL')

		expect(matches.length).toBeGreaterThanOrEqual(2)
		expect(matches[0].market).toBe('crypto')
		expect(matches[0].symbol).toBe('SOL')
		expect(matches[0].provider).toBe('bithumb')

		expect(matches[1].market).toBe('stock:US')
		expect(matches[1].symbol).toBe('SOL')
		expect(matches[1].provider).toBe('yahoo')
	})
})
