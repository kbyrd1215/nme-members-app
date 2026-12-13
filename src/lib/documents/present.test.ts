import { describe, expect, it } from 'vitest';
import { canViewInBrowser, groupByYear } from './present';

describe('groupByYear', () => {
	it('groups newest-first items by year and keeps the order', () => {
		const g = groupByYear([
			{ documentDate: '2027-03-01', n: 1 },
			{ documentDate: '2027-01-10', n: 2 },
			{ documentDate: '2026-12-31', n: 3 }
		]);
		expect(g.map((x) => x.year)).toEqual(['2027', '2026']);
		expect(g[0].items.map((x) => x.n)).toEqual([1, 2]);
		expect(g[1].items.map((x) => x.n)).toEqual([3]);
	});
	it('returns nothing for nothing', () => {
		expect(groupByYear([])).toEqual([]);
	});
});

describe('canViewInBrowser', () => {
	it('allows PDFs only', () => {
		expect(canViewInBrowser('application/pdf')).toBe(true);
		expect(
			canViewInBrowser('application/vnd.openxmlformats-officedocument.wordprocessingml.document')
		).toBe(false);
	});
});
