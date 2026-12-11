import { describe, expect, it } from 'vitest';
import { PALETTE_KEYS } from './rules';
import { STARTER_EVENT_TYPES } from './starter-types';

describe('starter event types', () => {
	it('are the five agreed types with unique keys, names, labels and orders', () => {
		expect(STARTER_EVENT_TYPES.map((t) => t.name)).toEqual([
			'Group Run',
			'Race',
			'Social',
			'Meeting',
			'Volunteer'
		]);
		for (const field of ['key', 'name', 'shortLabel', 'sortOrder'] as const) {
			const values = STARTER_EVENT_TYPES.map((t) => t[field]);
			expect(new Set(values).size).toBe(values.length);
		}
	});
	it('use labels of 2 to 4 characters and colours from the palette', () => {
		for (const t of STARTER_EVENT_TYPES) {
			expect(/^[A-Z0-9]{2,4}$/.test(t.shortLabel)).toBe(true);
			expect(PALETTE_KEYS).toContain(t.color);
		}
	});
});
