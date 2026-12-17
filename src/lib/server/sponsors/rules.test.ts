import { describe, expect, it } from 'vitest';
import { cardText, isUuid, looksLikePng, movedOrder, validateSponsor } from './rules';
import { LOGO_MAX_PIXELS, logoSizes } from '../../sponsors/limits';

const ok = { name: 'Acme Running', description: 'Our title sponsor.', websiteUrl: '', notes: '' };

describe('validateSponsor', () => {
	it('accepts a name alone and tidies spaces', () => {
		const r = validateSponsor({ ...ok, name: '  Acme   Running ', description: '' });
		expect(r).toEqual({
			ok: true,
			value: { name: 'Acme Running', description: '', websiteUrl: null, notes: null }
		});
	});
	it('refuses an empty name and over-long fields', () => {
		expect(validateSponsor({ ...ok, name: '  ' }).ok).toBe(false);
		expect(validateSponsor({ ...ok, name: 'a'.repeat(101) }).ok).toBe(false);
		expect(validateSponsor({ ...ok, description: 'a'.repeat(1001) }).ok).toBe(false);
		expect(validateSponsor({ ...ok, notes: 'a'.repeat(501) }).ok).toBe(false);
		expect(
			validateSponsor({
				...ok,
				name: 'a'.repeat(100),
				description: 'a'.repeat(1000),
				notes: 'a'.repeat(500)
			}).ok
		).toBe(true);
	});
	it('keeps line breaks in the description and refuses control characters', () => {
		const r = validateSponsor({ ...ok, description: 'one\r\ntwo' });
		expect(r.ok && r.value.description).toBe('one\ntwo');
		expect(validateSponsor({ ...ok, name: 'a\u0000b' }).ok).toBe(false);
		expect(validateSponsor({ ...ok, description: 'a\u0007b' }).ok).toBe(false);
	});
	it('accepts only https websites', () => {
		const r = validateSponsor({ ...ok, websiteUrl: 'https://example.org/sponsor' });
		expect(r.ok && r.value.websiteUrl).toBe('https://example.org/sponsor');
		for (const bad of [
			'http://example.org',
			'javascript:alert(1)',
			'example.org',
			'https://user:pw@example.org',
			'data:text/html,x'
		]) {
			expect(validateSponsor({ ...ok, websiteUrl: bad }).ok, bad).toBe(false);
		}
	});
});

describe('looksLikePng', () => {
	it('checks the eight signature bytes', () => {
		expect(looksLikePng(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe(
			true
		);
		expect(looksLikePng(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]))).toBe(false);
		expect(looksLikePng(new Uint8Array([0x89, 0x50, 0x4e]))).toBe(false);
	});
});

describe('cardText', () => {
	it('leaves short text and cuts long text at a word', () => {
		expect(cardText('short text')).toBe('short text');
		const long = 'word '.repeat(60);
		const t = cardText(long);
		expect(t.endsWith('…')).toBe(true);
		expect(t.length).toBeLessThanOrEqual(121);
		expect(t.endsWith('word…')).toBe(true);
	});
});

describe('movedOrder', () => {
	const ids = ['a', 'b', 'c'];
	it('moves one place and leaves the ends alone', () => {
		expect(movedOrder(ids, 'b', 'up')).toEqual(['b', 'a', 'c']);
		expect(movedOrder(ids, 'b', 'down')).toEqual(['a', 'c', 'b']);
		expect(movedOrder(ids, 'a', 'up')).toEqual(ids);
		expect(movedOrder(ids, 'c', 'down')).toEqual(ids);
		expect(movedOrder(ids, 'zzz', 'up')).toEqual(ids);
	});
	it('does not change the input', () => {
		const copy = [...ids];
		movedOrder(copy, 'b', 'up');
		expect(copy).toEqual(ids);
	});
});

describe('logoSizes and ids', () => {
	it('starts at the limit, never enlarges and gets smaller', () => {
		const s = logoSizes(3000, 1500);
		expect(s[0]).toEqual({ width: LOGO_MAX_PIXELS, height: 300 });
		expect(s[1].width).toBeLessThan(s[0].width);
		expect(logoSizes(100, 50)[0]).toEqual({ width: 100, height: 50 });
	});
	it('recognises uuids', () => {
		expect(isUuid('3f2b8c1e-5d4a-4b3c-9a1e-0123456789ab')).toBe(true);
		expect(isUuid('nope')).toBe(false);
	});
});
