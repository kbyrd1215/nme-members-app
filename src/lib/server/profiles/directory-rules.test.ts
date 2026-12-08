import { describe, expect, it } from 'vitest';
import { escapeLike, initials, parseDirectoryQuery } from './directory-rules';

describe('directory query', () => {
	it('escapes LIKE wildcards', () => {
		expect(escapeLike('50%_off\\')).toBe('50\\%\\_off\\\\');
	});
	it('refuses one-character searches and flags them', () => {
		expect(parseDirectoryQuery({ q: 'a' })).toMatchObject({ q: '', tooShort: true });
		expect(parseDirectoryQuery({ q: 'ab' })).toMatchObject({ q: 'ab', tooShort: false });
		expect(parseDirectoryQuery({ q: '   ' })).toMatchObject({ q: '', tooShort: false });
	});
	it('cleans spaces, caps length, and sanitises the page number', () => {
		expect(parseDirectoryQuery({ q: '  jo   smith ' }).q).toBe('jo smith');
		expect(parseDirectoryQuery({ q: 'x'.repeat(100) }).q.length).toBe(60);
		expect(parseDirectoryQuery({ page: '3' }).page).toBe(3);
		for (const p of ['0', '-4', 'abc', '', '1e9'])
			expect(parseDirectoryQuery({ page: p }).page).toBeGreaterThanOrEqual(1);
		expect(parseDirectoryQuery({ page: '99999' }).page).toBe(1000);
	});
	it('makes initials', () => {
		expect(initials('jo', 'smith')).toBe('JS');
		expect(initials('', '')).toBe('?');
	});
});
