import { describe, expect, it } from 'vitest';
import { validateCategory, viewSummary, type CategoryInput } from './rules';

const A = '3f2b8c1e-5a47-4d0b-9c6e-1a2b3c4d5e6f';
const B = '4a3c9d2f-6b58-4e1c-8d7f-2b3c4d5e6f70';
const base: CategoryInput = {
	name: 'General Discussion',
	description: 'Anything club related',
	sortOrder: '10',
	viewAll: true,
	viewClassificationIds: [],
	viewRoleIds: [],
	startRoleIds: [],
	moderateRoleIds: []
};

describe('validateCategory', () => {
	it('accepts a valid category and nulls an empty description', () => {
		const v = validateCategory({ ...base, description: '  ' });
		expect(v.ok).toBe(true);
		if (v.ok)
			expect([v.value.name, v.value.description, v.value.sortOrder]).toEqual([
				'General Discussion',
				null,
				10
			]);
	});
	it('requires a name of at most 60 characters', () => {
		expect(validateCategory({ ...base, name: ' ' }).ok).toBe(false);
		expect(validateCategory({ ...base, name: 'a'.repeat(61) }).ok).toBe(false);
		expect(validateCategory({ ...base, name: 'a'.repeat(60) }).ok).toBe(true);
	});
	it('limits the description to 200 characters', () => {
		expect(validateCategory({ ...base, description: 'x'.repeat(201) }).ok).toBe(false);
		expect(validateCategory({ ...base, description: 'x'.repeat(200) }).ok).toBe(true);
	});
	it('limits the order to 0 to 999', () => {
		expect(validateCategory({ ...base, sortOrder: '-1' }).ok).toBe(false);
		expect(validateCategory({ ...base, sortOrder: '1000' }).ok).toBe(false);
		expect(validateCategory({ ...base, sortOrder: '1.5' }).ok).toBe(false);
		expect(validateCategory({ ...base, sortOrder: '' }).ok).toBe(true);
	});
	it('refuses ids that are not ids, and keeps each id once', () => {
		expect(validateCategory({ ...base, viewAll: false, viewRoleIds: ['nope'] }).ok).toBe(false);
		const v = validateCategory({ ...base, viewAll: false, viewRoleIds: [A, A, B] });
		expect(v.ok && v.value.viewRoleIds).toEqual([A, B]);
	});
	it('refuses the everyone switch together with a viewing list', () => {
		expect(validateCategory({ ...base, viewAll: true, viewClassificationIds: [A] }).ok).toBe(false);
		expect(validateCategory({ ...base, viewAll: false, viewClassificationIds: [A] }).ok).toBe(true);
	});
	it('allows a category nobody can view', () => {
		expect(validateCategory({ ...base, viewAll: false }).ok).toBe(true);
	});
});

describe('viewSummary', () => {
	it('describes each case', () => {
		expect(viewSummary({ viewAll: true, classificationNames: [], roleNames: [] })).toBe(
			'Everyone who can open the forum'
		);
		expect(
			viewSummary({
				viewAll: false,
				classificationNames: ['Board Member'],
				roleNames: ['Treasurer']
			})
		).toBe('Board Member members, Treasurer role');
		expect(viewSummary({ viewAll: false, classificationNames: [], roleNames: [] })).toMatch(
			/^Nobody/
		);
	});
});
