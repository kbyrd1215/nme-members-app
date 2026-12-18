import { describe, expect, it } from 'vitest';
import { shortcutsFor } from './shortcuts';

const access = (sections: string[], permissions: string[]) => ({
	sections: new Set(sections),
	permissions: new Set(permissions)
});
const SECTIONS = [
	'directory',
	'calendar',
	'club_documents',
	'board_minutes',
	'financial_statements',
	'races',
	'forum',
	'news_blog',
	'sponsors'
];
const ALL_PERMISSIONS = [
	'member.view_admin',
	'notification.send',
	'quote.manage',
	'event.manage',
	'access.configure',
	'audit.view',
	'document.manage',
	'content.manage',
	'sponsor.manage'
];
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
		const all = access(SECTIONS, ALL_PERMISSIONS);
		expect(shortcutsFor(all)).toHaveLength(22);
	});
	it('never lists a shortcut twice', () => {
		const hrefs = shortcutsFor(access(SECTIONS, ALL_PERMISSIONS)).map((s) => s.href);
		expect(new Set(hrefs).size).toBe(hrefs.length);
	});
	it('shows each document section only to people who hold it', () => {
		expect(labels(access(['club_documents'], []))).toContain('Club documents');
		expect(labels(access(['club_documents'], []))).not.toContain('Board meeting minutes');
		expect(labels(access(['board_minutes'], []))).toContain('Board meeting minutes');
		expect(labels(access(['financial_statements'], []))).toContain('Financial statements');
		expect(labels(access([], []))).not.toContain('Club documents');
	});
	it('shows document administration to any one of the three manage permissions, and to nobody else', () => {
		for (const p of ['document.manage', 'minutes.manage', 'financial.manage'])
			expect(labels(access([], [p]))).toContain('Document administration');
		expect(labels(access(['club_documents'], ['event.manage']))).not.toContain(
			'Document administration'
		);
	});
});

describe('race shortcuts', () => {
	it('shows Races and My race history only with the Races section', () => {
		expect(labels(access(['races'], []))).toEqual(
			expect.arrayContaining(['Races', 'My race history'])
		);
		expect(labels(access(['calendar'], []))).not.toContain('Races');
	});
});

describe('forum shortcut', () => {
	it('shows Forum only with the Forum section', () => {
		expect(labels(access(['forum'], []))).toContain('Forum');
		expect(labels(access(['races'], []))).not.toContain('Forum');
	});
});

describe('news, blog and sponsor shortcuts', () => {
	it('shows News and Blog and Club sponsors only with their sections', () => {
		expect(labels(access(['news_blog'], []))).toContain('News and Blog');
		expect(labels(access(['news_blog'], []))).not.toContain('Club sponsors');
		expect(labels(access(['sponsors'], []))).toContain('Club sponsors');
		expect(labels(access(['sponsors'], []))).not.toContain('News and Blog');
		expect(labels(access([], []))).toEqual(['My profile', 'Notifications', 'Account security']);
	});
	it('shows each administration shortcut only for its own permission', () => {
		expect(labels(access([], ['content.manage']))).toContain('News and Blog (administration)');
		expect(labels(access([], ['content.manage']))).not.toContain('Sponsor administration');
		expect(labels(access([], ['sponsor.manage']))).toContain('Sponsor administration');
		expect(labels(access([], ['sponsor.manage']))).not.toContain('News and Blog (administration)');
		expect(labels(access(['news_blog', 'sponsors'], ['event.manage']))).not.toContain(
			'Sponsor administration'
		);
	});
});
