import { describe, expect, it } from 'vitest';
import { CLASSIFICATIONS, PERMISSIONS, ROLES, ROLE_PERMISSIONS } from './seed-data';

describe('seed data', () => {
	it('has the two classifications, with 2FA required for Board Member only', () => {
		expect(CLASSIFICATIONS.map((c) => [c.key, c.requires2fa])).toEqual([
			['general_member', false],
			['board_member', true]
		]);
	});
	it('has the six roles, with 2FA required for the two administrator roles only', () => {
		expect(ROLES).toHaveLength(6);
		expect(
			ROLES.filter((r) => r.requires2fa)
				.map((r) => r.key)
				.sort()
		).toEqual(['system_administrator', 'user_administrator']);
	});
	it('keeps keys unique and every granted permission defined', () => {
		const keys = PERMISSIONS.map((p) => p.key);
		expect(new Set(keys).size).toBe(keys.length);
		for (const [roleKey, perms] of Object.entries(ROLE_PERMISSIONS)) {
			expect(ROLES.some((r) => r.key === roleKey)).toBe(true);
			for (const p of perms) expect(keys).toContain(p);
		}
	});
	it('gives the User Administrator every member.* permission but not audit.view; System Administrator everything', () => {
		const memberKeys = PERMISSIONS.filter((p) => p.key.startsWith('member.'))
			.map((p) => p.key)
			.sort();
		expect([...ROLE_PERMISSIONS.user_administrator].sort()).toEqual(memberKeys);
		expect(ROLE_PERMISSIONS.user_administrator).not.toContain('audit.view');
		expect([...ROLE_PERMISSIONS.system_administrator].sort()).toEqual(
			PERMISSIONS.map((p) => p.key).sort()
		);
	});
});
