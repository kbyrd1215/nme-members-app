import { describe, expect, it } from 'vitest';
import { decide, openSections } from './decide';

const s = (permissions: string[], sections: string[]) => ({
	permissions: new Set(permissions),
	sections: new Set(sections)
});

describe('decide', () => {
	it('denies by default', () => {
		expect(decide(s(['a'], ['x']), {})).toBe(false);
		expect(decide(s([], []), { section: 'x' })).toBe(false);
		expect(decide(s([], []), { permission: 'a' })).toBe(false);
	});
	it('allows a section the member can open', () => {
		expect(decide(s([], ['calendar']), { section: 'calendar' })).toBe(true);
	});
	it('needs both the section and the permission when both are asked for', () => {
		const need = { section: 'board_minutes', permission: 'minutes.edit' };
		expect(decide(s(['minutes.edit'], []), need)).toBe(false);
		expect(decide(s([], ['board_minutes']), need)).toBe(false);
		expect(decide(s(['minutes.edit'], ['board_minutes']), need)).toBe(true);
	});
	it('needs only the permission for the admin area', () => {
		expect(decide(s(['member.view_admin'], []), { permission: 'member.view_admin' })).toBe(true);
	});
});

describe('openSections', () => {
	it('merges classification sections and exceptions without duplicates', () => {
		expect([...openSections(['a', 'b'], ['b', 'c'])].sort()).toEqual(['a', 'b', 'c']);
		expect(openSections([], []).size).toBe(0);
	});
});
