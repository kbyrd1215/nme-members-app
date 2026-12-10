import { describe, expect, it } from 'vitest';
import { adminLanding, ADMIN_AREA_PERMISSIONS } from './admin-area';

describe('admin area', () => {
	it('opens for each administration permission', () => {
		expect([...ADMIN_AREA_PERMISSIONS]).toEqual([
			'member.view_admin',
			'notification.send',
			'quote.manage'
		]);
	});
	it('sends each person to the first screen they may use', () => {
		expect(adminLanding(new Set(['member.view_admin', 'quote.manage']))).toBe('/admin/members');
		expect(adminLanding(new Set(['notification.send', 'quote.manage']))).toBe(
			'/admin/notifications'
		);
		expect(adminLanding(new Set(['quote.manage']))).toBe('/admin/quotes');
	});
});
