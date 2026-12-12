import { describe, expect, it } from 'vitest';
import { shortcutsFor } from './shortcuts';

const access = (sections: string[], permissions: string[]) => ({
	sections: new Set(sections),
	permissions: new Set(permissions)
});
const labels = (a: ReturnType<typeof access>) => shortcutsFor(a).map((s) => s.label);

describe('shortcutsFor', () => {
	it('gives every member the three personal shortcuts, in a fixed order', () => {
		expect(labels(access([], []))).toEqual(['My profile', 'Notifications', 'Account security']);
	});
	it('adds the directory only with the directory section', () => {
		expect(labels(access(['directory'], []))).toContain('Member directory');
		expect(labels(access(['calendar'], []))).not.toContain('Member directory');
	});
	it('adds the calendar only with the calendar section', () => {
		expect(labels(access(['calendar'], []))).toContain('Calendar');
		expect(labels(access(['directory'], []))).not.toContain('Calendar');
	});
	it('adds each administration shortcut only for its own permission', () => {
		const l = labels(access([], ['notification.send']));
		expect(l).toContain('Send a notification');
		expect(l).not.toContain('Manage quotes');
		expect(l).not.toContain('Members (administration)');
		expect(labels(access([], ['quote.manage']))).toContain('Manage quotes');
		expect(labels(access([], ['audit.view']))).toContain('Audit log');
	});
	it('shows every shortcut to someone with everything', () => {
		const all = access(
			['directory', 'calendar'],
			[
				'member.view_admin',
				'notification.send',
				'quote.manage',
				'event.manage',
				'access.configure',
				'audit.view'
			]
		);
		expect(shortcutsFor(all)).toHaveLength(11);
	});
	it('never lists a shortcut twice', () => {
		const hrefs = shortcutsFor(
			access(
				['directory', 'calendar'],
				[
					'member.view_admin',
					'notification.send',
					'quote.manage',
					'event.manage',
					'access.configure',
					'audit.view'
				]
			)
		).map((s) => s.href);
		expect(new Set(hrefs).size).toBe(hrefs.length);
	});
});
