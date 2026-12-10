import { describe, expect, it } from 'vitest';
import { QUOTE_AUTHOR_MAX, QUOTE_TEXT_MAX, quoteKey, validateQuote } from './rules';

describe('validateQuote', () => {
	it('trims, collapses spaces and makes an empty author null', () => {
		const r = validateQuote({ text: '  Keep   going\n now ', author: '   ' });
		expect(r.ok && r.value).toEqual({ text: 'Keep going now', author: null });
	});
	it('keeps an author', () => {
		const r = validateQuote({ text: 'Run.', author: ' A. Runner ' });
		expect(r.ok && r.value.author).toBe('A. Runner');
	});
	it('requires text', () => {
		expect(validateQuote({ text: '   ', author: '' }).ok).toBe(false);
	});
	it('enforces the limits', () => {
		expect(validateQuote({ text: 'x'.repeat(QUOTE_TEXT_MAX), author: '' }).ok).toBe(true);
		expect(validateQuote({ text: 'x'.repeat(QUOTE_TEXT_MAX + 1), author: '' }).ok).toBe(false);
		expect(validateQuote({ text: 'ok', author: 'x'.repeat(QUOTE_AUTHOR_MAX + 1) }).ok).toBe(false);
	});
	it('refuses control characters', () => {
		expect(validateQuote({ text: 'a\u0000b', author: '' }).ok).toBe(false);
	});
	it('compares quotes ignoring case and spacing', () => {
		expect(quoteKey('  Never  GIVE up ')).toBe(quoteKey('never give up'));
	});
});
