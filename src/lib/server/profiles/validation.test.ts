import { describe, expect, it } from 'vitest';
import {
	cleanText,
	formatJoinMonth,
	hasMailingAddress,
	isUuid,
	validateAddress,
	validateJoinDate,
	validatePhone,
	validateSocialLinks
} from './validation';

describe('cleanText', () => {
	it('trims, collapses spaces, removes control characters, and maps empty to null', () => {
		expect(cleanText('  a \u0000\u0007 b  ')).toBe('a b');
		expect(cleanText('   ')).toBeNull();
	});
});

describe('validatePhone', () => {
	it('accepts normal formats and empty', () => {
		expect(validatePhone('(662) 555-0123')).toEqual({ ok: true, value: '(662) 555-0123' });
		expect(validatePhone('+1 662.555.0123')).toMatchObject({ ok: true });
		expect(validatePhone('  ')).toEqual({ ok: true, value: null });
	});
	it('refuses letters, markup and wrong lengths', () => {
		expect(validatePhone('555-CALL-NOW')).toMatchObject({ ok: false });
		expect(validatePhone('<b>5555555</b>')).toMatchObject({ ok: false });
		expect(validatePhone('12345')).toMatchObject({ ok: false });
		expect(validatePhone('1'.repeat(21))).toMatchObject({ ok: false });
	});
});

describe('validateAddress', () => {
	const blank = { line1: '', line2: '', city: '', region: '', postalCode: '' };
	it('maps blanks to null and trims', () => {
		expect(validateAddress({ ...blank, line1: ' 1 Main St ', city: 'Tupelo' })).toEqual({
			ok: true,
			value: { line1: '1 Main St', line2: null, city: 'Tupelo', region: null, postalCode: null }
		});
	});
	it('enforces length limits', () => {
		expect(validateAddress({ ...blank, line1: 'x'.repeat(101) })).toMatchObject({ ok: false });
		expect(validateAddress({ ...blank, postalCode: 'x'.repeat(21) })).toMatchObject({ ok: false });
	});
	it('needs street and city to count as a mailing address', () => {
		expect(hasMailingAddress({ line1: '1 Main', city: 'Tupelo' })).toBe(true);
		expect(hasMailingAddress({ line1: '1 Main', city: null })).toBe(false);
		expect(hasMailingAddress({ line1: null, city: null })).toBe(false);
	});
});

describe('validateSocialLinks', () => {
	const r = (url: string, label = '') => validateSocialLinks([{ label, url }]);
	it('accepts https links and labels them by host when no label is given', () => {
		expect(r('https://www.strava.com/athletes/1')).toMatchObject({
			ok: true,
			value: [{ label: 'strava.com' }]
		});
		expect(r('https://instagram.com/x', 'Insta')).toMatchObject({
			ok: true,
			value: [{ label: 'Insta' }]
		});
	});
	it('refuses http, javascript, data, and non-URLs', () => {
		for (const u of [
			'http://example.com',
			'javascript:alert(1)',
			'data:text/html,hi',
			'example.com',
			'https://localhost',
			'ftp://example.com/x'
		]) {
			expect(r(u), u).toMatchObject({ ok: false });
		}
	});
	it('skips empty rows, refuses a label without an address, and limits to five', () => {
		expect(validateSocialLinks([{ label: '', url: '' }])).toEqual({ ok: true, value: [] });
		expect(validateSocialLinks([{ label: 'x', url: '' }])).toMatchObject({ ok: false });
		const six = Array.from({ length: 6 }, (_, i) => ({ label: '', url: `https://site${i}.com` }));
		expect(validateSocialLinks(six)).toMatchObject({ ok: false });
		expect(validateSocialLinks(six.slice(0, 5))).toMatchObject({ ok: true });
	});
	it('refuses the same address twice, even with a trailing slash or different label', () => {
		expect(
			validateSocialLinks([
				{ label: 'a', url: 'https://strava.com/x' },
				{ label: 'b', url: 'https://strava.com/x' }
			])
		).toMatchObject({ ok: false });
		expect(
			validateSocialLinks([
				{ label: '', url: 'https://example.com' },
				{ label: '', url: 'https://example.com/' }
			])
		).toMatchObject({ ok: false });
		expect(
			validateSocialLinks([
				{ label: '', url: 'https://example.com/a' },
				{ label: '', url: 'https://example.com/b' }
			])
		).toMatchObject({ ok: true });
	});
	it('limits label and address length', () => {
		expect(r('https://example.com/' + 'a'.repeat(200))).toMatchObject({ ok: false });
		expect(r('https://example.com', 'x'.repeat(31))).toMatchObject({ ok: false });
	});
});

describe('join date', () => {
	const today = new Date(Date.UTC(2026, 11, 8));
	it('accepts real past dates and today', () => {
		expect(validateJoinDate('2019-03-15', today)).toEqual({ ok: true, value: '2019-03-15' });
		expect(validateJoinDate('2026-12-08', today)).toMatchObject({ ok: true });
	});
	it('refuses blanks, bad formats, impossible dates, the future, and pre-1900', () => {
		for (const s of ['', 'March 2019', '2019-13-01', '2019-02-30', '2027-01-01', '1899-12-31']) {
			expect(validateJoinDate(s, today), s).toMatchObject({ ok: false });
		}
	});
	it('formats Month YYYY and shows nothing for missing values', () => {
		expect(formatJoinMonth('2019-03-15')).toBe('March 2019');
		expect(formatJoinMonth('2024-12-01')).toBe('December 2024');
		expect(formatJoinMonth(null)).toBeNull();
		expect(formatJoinMonth('garbage')).toBeNull();
	});
});

describe('isUuid', () => {
	it('recognises uuids only', () => {
		expect(isUuid('3f2b8c1e-5d4a-4b6f-9a1e-0c2d3e4f5a6b')).toBe(true);
		expect(isUuid('nope')).toBe(false);
		expect(isUuid("1' OR '1'='1")).toBe(false);
	});
});
