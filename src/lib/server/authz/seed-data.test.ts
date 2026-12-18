import { describe, expect, it } from 'vitest';
import {
	CLASSIFICATIONS,
	DEFAULT_CLASSIFICATION_SECTIONS,
	DEFAULT_ROLE_PERMISSIONS,
	LOCKED_ROLE_KEY,
	PERMISSIONS,
	ROLES,
	SECTIONS,
	TWO_FACTOR_LOCKED_ROLE_KEYS
} from './seed-data';

describe('seed data', () => {
	it('has the two classifications; Board Member requires 2FA by default (editable later)', () => {
		expect(CLASSIFICATIONS.map((c) => [c.key, c.requires2fa])).toEqual([
			['general_member', false],
			['board_member', true]
		]);
		expect(CLASSIFICATIONS.every((c) => c.isSystem)).toBe(true);
	});
	it('has the seven roles, with 2FA required for the two administrator roles only', () => {
		expect(ROLES).toHaveLength(7);
		expect(
			ROLES.filter((r) => r.requires2fa)
				.map((r) => r.key)
				.sort()
		).toEqual(['system_administrator', 'user_administrator']);
		expect(ROLES.every((r) => r.isSystem)).toBe(true);
	});
	it('keeps keys unique and every default permission defined', () => {
		const keys = PERMISSIONS.map((p) => p.key);
		expect(new Set(keys).size).toBe(keys.length);
		for (const [roleKey, perms] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
			expect(ROLES.some((r) => r.key === roleKey)).toBe(true);
			for (const p of perms) expect(keys).toContain(p);
		}
	});
	it('gives the User Administrator the member.* permissions plus notification.send, but not audit.view or access.configure', () => {
		const memberKeys = PERMISSIONS.filter((p) => p.key.startsWith('member.'))
			.map((p) => p.key)
			.sort();
		const ua = DEFAULT_ROLE_PERMISSIONS.user_administrator;
		expect([...ua].sort()).toEqual([...memberKeys, 'notification.send'].sort());
		expect(ua).toContain('member.grant_exception');
		expect(ua).toContain('member.view_private_contact');
		expect(ua).not.toContain('audit.view');
		expect(ua).not.toContain('access.configure');
	});
	it('lets the Content Editor send notifications and manage quotes (Phase 4)', () => {
		expect(DEFAULT_ROLE_PERMISSIONS.content_editor).toEqual([
			'notification.send',
			'quote.manage',
			'document.manage',
			'sponsor.manage',
			'content.manage'
		]);
		expect(DEFAULT_ROLE_PERMISSIONS.user_administrator).not.toContain('quote.manage');
		expect(PERMISSIONS.map((p) => p.key)).toContain('quote.manage');
		expect(PERMISSIONS).toHaveLength(28);
	});
	it('gives the Event Manager the three event permissions and the two race permissions, and nobody else but the System Administrator (Phases 5 and 7)', () => {
		expect(DEFAULT_ROLE_PERMISSIONS.event_manager).toEqual([
			'event.manage',
			'event.delete',
			'event.manage_types',
			'race.manage',
			'race.manage_types'
		]);
		for (const [roleKey, keys] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
			if (roleKey !== 'event_manager')
				expect(keys.some((k) => k.startsWith('event.') || k.startsWith('race.'))).toBe(false);
		}
	});
	it('gives each document permission to one working role besides the System Administrator (Phase 6)', () => {
		expect(DEFAULT_ROLE_PERMISSIONS.treasurer).toEqual(['financial.manage']);
		expect(DEFAULT_ROLE_PERMISSIONS.board_secretary).toEqual(['minutes.manage']);
		expect(DEFAULT_ROLE_PERMISSIONS.content_editor).not.toContain('minutes.manage');
		expect(DEFAULT_ROLE_PERMISSIONS.content_editor).not.toContain('financial.manage');
		expect(PERMISSIONS.map((p) => p.key)).toEqual(
			expect.arrayContaining(['document.manage', 'minutes.manage', 'financial.manage'])
		);
	});
	it('defines nine sections with unique keys', () => {
		expect(SECTIONS).toHaveLength(9);
		expect(new Set(SECTIONS.map((s) => s.key)).size).toBe(9);
	});
	it('gives General Member seven sections (no board pages) and Board Member all nine', () => {
		const gm = DEFAULT_CLASSIFICATION_SECTIONS.general_member;
		expect(gm).toHaveLength(7);
		expect(gm).not.toContain('board_minutes');
		expect(gm).not.toContain('financial_statements');
		expect(DEFAULT_CLASSIFICATION_SECTIONS.board_member).toHaveLength(9);
	});
	it('refers only to sections and roles that exist', () => {
		const keys = SECTIONS.map((s) => s.key) as string[];
		for (const list of Object.values(DEFAULT_CLASSIFICATION_SECTIONS))
			for (const k of list) expect(keys).toContain(k);
		expect(ROLES.map((r) => r.key) as string[]).toContain(LOCKED_ROLE_KEY);
		for (const k of TWO_FACTOR_LOCKED_ROLE_KEYS)
			expect(ROLES.map((r) => r.key) as string[]).toContain(k);
	});
});
