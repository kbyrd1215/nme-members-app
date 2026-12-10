import { describe, expect, it } from 'vitest';
import { parseCsv, planImport } from './csv';
import { quoteKey } from './rules';

describe('parseCsv', () => {
	it('reads quoted fields, doubled quote marks, commas and line breaks inside quotes', () => {
		const rows = parseCsv('text,author\r\n"Hello, ""world""",Me\r\n"two\nlines",\r\n');
		expect(rows).toEqual([
			['text', 'author'],
			['Hello, "world"', 'Me'],
			['two\nlines', '']
		]);
	});
	it('ignores a byte-order mark and blank lines', () => {
		expect(parseCsv('﻿text\n\nA\n')).toEqual([['text'], ['A']]);
	});
});

describe('planImport', () => {
	it('imports valid rows, rejects bad ones with row numbers, and skips duplicates', () => {
		const csv = 'Text,Author\nOne,A\n,Nobody\nTwo,\none ,B\nThree,C\n';
		const plan = planImport(csv, new Set([quoteKey('Three')]));
		if ('error' in plan) throw new Error(plan.error);
		expect(plan.valid.map((q) => q.text)).toEqual(['One', 'Two']);
		expect(plan.valid[1].author).toBe(null);
		expect(plan.rejected.map((r) => r.row)).toEqual([3]);
		expect(plan.duplicates.map((d) => d.row)).toEqual([5, 6]);
	});
	it('works with only a text column', () => {
		const plan = planImport('text\nA\nB\n', new Set());
		if ('error' in plan) throw new Error(plan.error);
		expect(plan.valid).toHaveLength(2);
	});
	it('explains a missing header', () => {
		expect('error' in planImport('quote,who\nA,B\n', new Set())).toBe(true);
		expect('error' in planImport('', new Set())).toBe(true);
	});
});
