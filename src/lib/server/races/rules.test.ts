import { describe, expect, it } from 'vitest';
import { PALETTE } from '../../events/palette';
import { isUuid, validateRaceType } from './rules';
import { STARTER_RACE_TYPES } from './starter-types';

const ok = { name: 'Gravel', shortLabel: 'grv', color: 'teal', sortOrder: '' };

describe('validateRaceType', () => {
	it('accepts a valid type, upper-cases the label and defaults the order to 0', () => {
		const v = validateRaceType(ok);
		expect(v.ok).toBe(true);
		if (v.ok)
			expect(v.value).toEqual({ name: 'Gravel', shortLabel: 'GRV', color: 'teal', sortOrder: 0 });
	});
	it('tidies spaces in the name', () => {
		const v = validateRaceType({ ...ok, name: '  Fun   Run ' });
		expect(v.ok && v.value.name).toBe('Fun Run');
	});
	it('refuses an empty name, one over 40 characters and one with control characters', () => {
		expect(validateRaceType({ ...ok, name: '   ' }).ok).toBe(false);
		expect(validateRaceType({ ...ok, name: 'x'.repeat(41) }).ok).toBe(false);
		expect(validateRaceType({ ...ok, name: 'x'.repeat(40) }).ok).toBe(true);
		expect(validateRaceType({ ...ok, name: `a${String.fromCharCode(7)}b` }).ok).toBe(false);
	});
	it('needs a short label of 2 to 4 letters or digits', () => {
		for (const bad of ['', 'A', 'ABCDE', 'A-B', 'A B', 'ÄB'])
			expect(validateRaceType({ ...ok, shortLabel: bad }).ok, bad).toBe(false);
		for (const good of ['AB', 'a1', 'ABCD', '5K'])
			expect(validateRaceType({ ...ok, shortLabel: good }).ok, good).toBe(true);
	});
	it('accepts only palette colours', () => {
		expect(validateRaceType({ ...ok, color: 'pink' }).ok).toBe(false);
		for (const p of PALETTE) expect(validateRaceType({ ...ok, color: p.key }).ok).toBe(true);
	});
	it('keeps the order to whole numbers from 0 to 999', () => {
		expect(validateRaceType({ ...ok, sortOrder: '999' }).ok).toBe(true);
		for (const bad of ['-1', '1000', '1.5', 'abc'])
			expect(validateRaceType({ ...ok, sortOrder: bad }).ok, bad).toBe(false);
	});
});

describe('isUuid', () => {
	it('recognises ids', () => {
		expect(isUuid('3f0c2a54-5c52-4a53-9d6c-0b0a5f6f3c11')).toBe(true);
		expect(isUuid('nope')).toBe(false);
	});
});

describe('starter race types', () => {
	it('are the six agreed types with unique keys, names, labels, orders', () => {
		expect(STARTER_RACE_TYPES.map((t) => t.name)).toEqual([
			'Road',
			'Trail',
			'Triathlon',
			'Track',
			'Bike',
			'Other'
		]);
		for (const field of ['key', 'name', 'shortLabel', 'sortOrder'] as const) {
			const values = STARTER_RACE_TYPES.map((t) => t[field]);
			expect(new Set(values).size).toBe(values.length);
		}
	});
	it('use valid labels and palette colours, and give blue, orange and purple to the first three', () => {
		for (const t of STARTER_RACE_TYPES)
			expect(
				validateRaceType({
					name: t.name,
					shortLabel: t.shortLabel,
					color: t.color,
					sortOrder: String(t.sortOrder)
				}).ok,
				t.name
			).toBe(true);
		expect(STARTER_RACE_TYPES.slice(0, 3).map((t) => t.color)).toEqual([
			'blue',
			'orange',
			'purple'
		]);
	});
});
