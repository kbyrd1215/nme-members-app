import { describe, expect, it } from 'vitest';
import { ALWAYS_ALLOWED_PREFIXES, SECTION_ROUTES, sectionForPath } from './sections';
import { SECTIONS } from './seed-data';

describe('section routes', () => {
	it('has a route entry for every section and no extras', () => {
		expect(Object.keys(SECTION_ROUTES).sort()).toEqual(SECTIONS.map((s) => s.key).sort());
	});
	it('maps paths to sections, including sub-paths, but not look-alike prefixes', () => {
		expect(sectionForPath('/calendar')).toBe('calendar');
		expect(sectionForPath('/calendar/2026/events')).toBe('calendar');
		expect(sectionForPath('/board/minutes/2026-01')).toBe('board_minutes');
		expect(sectionForPath('/board/financial-statements')).toBe('financial_statements');
		expect(sectionForPath('/calendarfoo')).toBeNull();
		expect(sectionForPath('/board')).toBeNull();
	});
	it('does not put the admin area or always-allowed pages inside a section', () => {
		for (const p of ['/admin', '/admin/members', ...ALWAYS_ALLOWED_PREFIXES, '/'])
			expect(sectionForPath(p)).toBeNull();
	});
	it('has no prefix that sits under another section prefix', () => {
		const all = Object.entries(SECTION_ROUTES).flatMap(([k, ps]) => ps.map((p) => [k, p] as const));
		for (const [k1, p1] of all)
			for (const [k2, p2] of all)
				if (k1 !== k2) expect(p1 === p2 || p1.startsWith(p2 + '/')).toBe(false);
	});
});
