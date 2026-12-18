import { describe, expect, it } from 'vitest';
import { adminLanding, ADMIN_AREA_PERMISSIONS } from './admin-area';

describe('admin area', () => {
	it('opens for each administration permission', () => {
		expect([...ADMIN_AREA_PERMISSIONS]).toEqual([
			'member.view_admin',
			'notification.send',
			'quote.manage',
			'event.manage',
			'event.manage_types',
			'race.manage_types',
			'forum.manage_categories',
			'content.manage',
			'sponsor.manage',
			'document.manage',
			'minutes.manage',
			'financial.manage'
		]);
	});
	it('sends each person to the first screen they may use', () => {
		expect(adminLanding(new Set(['member.view_admin', 'quote.manage']))).toBe('/admin/members');
		expect(adminLanding(new Set(['notification.send', 'quote.manage']))).toBe(
			'/admin/notifications'
		);
		expect(adminLanding(new Set(['quote.manage', 'event.manage']))).toBe('/admin/quotes');
		expect(adminLanding(new Set(['event.manage', 'event.manage_types']))).toBe('/admin/events');
		expect(
			adminLanding(new Set(['event.manage_types', 'race.manage_types', 'document.manage']))
		).toBe('/admin/event-types');
		expect(adminLanding(new Set(['race.manage_types', 'document.manage']))).toBe(
			'/admin/race-types'
		);
		expect(adminLanding(new Set(['race.manage']))).not.toBe('/admin/race-types');
		expect(adminLanding(new Set(['forum.manage_categories', 'document.manage']))).toBe(
			'/admin/forum'
		);
		expect(adminLanding(new Set(['content.manage', 'sponsor.manage', 'document.manage']))).toBe(
			'/admin/content'
		);
		expect(adminLanding(new Set(['sponsor.manage', 'document.manage']))).toBe('/admin/sponsors');
		expect(adminLanding(new Set(['minutes.manage']))).toBe('/admin/documents');
		expect(adminLanding(new Set(['financial.manage']))).toBe('/admin/documents');
	});
});
