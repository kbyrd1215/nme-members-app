import { describe, expect, it } from 'vitest';
import { ANONYMOUS_LABEL, displayName, type NameFields } from './display';

const normal: NameFields = { id: 'm1', firstName: 'Ann', lastName: 'Example', anonymizedAt: null };
const anon: NameFields = { ...normal, anonymizedAt: new Date('2026-01-01') };

describe('displayName', () => {
	it('shows the full name for a normal member', () => {
		expect(displayName(normal, null)).toBe('Ann Example');
	});
	it('shows "Anonymous member" to other members and signed-out viewers', () => {
		expect(displayName(anon, { memberId: 'someone-else', isAdmin: false })).toBe(ANONYMOUS_LABEL);
		expect(displayName(anon, null)).toBe(ANONYMOUS_LABEL);
	});
	it('shows the real name to administrators and to the member themselves (T14)', () => {
		expect(displayName(anon, { memberId: 'admin', isAdmin: true })).toBe('Ann Example');
		expect(displayName(anon, { memberId: 'm1', isAdmin: false })).toBe('Ann Example');
	});
});
