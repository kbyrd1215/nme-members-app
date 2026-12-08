import { describe, expect, it } from 'vitest';
import { canManageRole, diffRoles, hasPermission, requiresTwoFactor } from './rules';
import { DEFAULT_ROLE_PERMISSIONS, PERMISSIONS } from './seed-data';

const ALL = PERMISSIONS.map((p) => p.key);

describe('authorization rules', () => {
	it('denies by default', () => {
		expect(hasPermission(new Set(), 'member.create')).toBe(false);
		expect(hasPermission(new Set(['member.create']), 'member.delete')).toBe(false);
	});
	it('requires 2FA when the classification or any role asks for it', () => {
		expect(requiresTwoFactor(false, [])).toBe(false);
		expect(requiresTwoFactor(true, [])).toBe(true);
		expect(requiresTwoFactor(false, [false, true])).toBe(true);
	});
	it('lets nobody grant a role carrying permissions they lack', () => {
		const userAdmin = new Set(DEFAULT_ROLE_PERMISSIONS.user_administrator);
		expect(canManageRole(userAdmin, DEFAULT_ROLE_PERMISSIONS.user_administrator)).toBe(true);
		expect(canManageRole(userAdmin, ALL)).toBe(false); // cannot promote to System Administrator
		expect(canManageRole(new Set(ALL), ALL)).toBe(true);
		expect(canManageRole(new Set(), [])).toBe(true); // roles with no permissions yet are harmless
	});
	it('works out added and removed roles', () => {
		expect(diffRoles(['a', 'b'], ['b', 'c'])).toEqual({ added: ['c'], removed: ['a'] });
		expect(diffRoles(['a'], ['a'])).toEqual({ added: [], removed: [] });
	});
});
