import { describe, expect, it } from 'vitest';
import { isKind, isUuid, validateArticle, validateCoverAlt, type ArticleInput } from './rules';

const author = '3f2b8c1e-5d4a-4b3c-9a1e-0123456789ab';
const base: ArticleInput = {
	title: 'Club picnic',
	excerpt: '',
	body: 'Come along.',
	authorId: author,
	publishedOn: '',
	links: []
};
const TODAY = '2026-12-17';

describe('validateArticle', () => {
	it('accepts a simple article and tidies the title', () => {
		const r = validateArticle('news', { ...base, title: '  Club   picnic ' }, false, TODAY);
		expect(r).toEqual({
			ok: true,
			value: {
				title: 'Club picnic',
				excerpt: null,
				body: 'Come along.',
				authorId: author,
				publishedOn: null,
				links: []
			}
		});
	});
	it('needs a title, and the text only to publish', () => {
		expect(validateArticle('news', { ...base, title: ' ' }, false, TODAY).ok).toBe(false);
		expect(validateArticle('news', { ...base, body: '' }, false, TODAY).ok).toBe(true);
		expect(validateArticle('news', { ...base, body: '  ' }, true, TODAY).ok).toBe(false);
	});
	it('enforces the length limits at the edge', () => {
		expect(validateArticle('news', { ...base, title: 'a'.repeat(120) }, false, TODAY).ok).toBe(
			true
		);
		expect(validateArticle('news', { ...base, title: 'a'.repeat(121) }, false, TODAY).ok).toBe(
			false
		);
		expect(validateArticle('news', { ...base, excerpt: 'a'.repeat(201) }, false, TODAY).ok).toBe(
			false
		);
		expect(validateArticle('news', { ...base, body: 'a'.repeat(5000) }, true, TODAY).ok).toBe(true);
		expect(validateArticle('news', { ...base, body: 'a'.repeat(5001) }, true, TODAY).ok).toBe(
			false
		);
		expect(validateArticle('blog', { ...base, body: 'a'.repeat(20000) }, true, TODAY).ok).toBe(
			true
		);
		expect(validateArticle('blog', { ...base, body: 'a'.repeat(20001) }, true, TODAY).ok).toBe(
			false
		);
	});
	it('keeps line breaks in the body and refuses control characters', () => {
		const r = validateArticle('blog', { ...base, body: 'a\r\n\r\nb' }, true, TODAY);
		expect(r.ok && r.value.body).toBe('a\n\nb');
		expect(validateArticle('blog', { ...base, body: 'a\u0000b' }, true, TODAY).ok).toBe(false);
		expect(validateArticle('blog', { ...base, title: 'a\u0007' }, true, TODAY).ok).toBe(false);
	});
	it('checks the author and the date', () => {
		expect(validateArticle('news', { ...base, authorId: 'x' }, false, TODAY).ok).toBe(false);
		expect(validateArticle('news', { ...base, publishedOn: '2026-12-17' }, true, TODAY).ok).toBe(
			true
		);
		expect(validateArticle('news', { ...base, publishedOn: '2026-12-18' }, true, TODAY).ok).toBe(
			false
		);
		expect(validateArticle('news', { ...base, publishedOn: '2026-02-30' }, true, TODAY).ok).toBe(
			false
		);
		expect(validateArticle('news', { ...base, publishedOn: 'yesterday' }, true, TODAY).ok).toBe(
			false
		);
	});
	it('allows up to three https links on News and none on Blog', () => {
		const link = (n: number) => ({ label: `L${n}`, url: `https://example.org/${n}` });
		expect(
			validateArticle('news', { ...base, links: [link(1), link(2), link(3)] }, true, TODAY).ok
		).toBe(true);
		expect(
			validateArticle('news', { ...base, links: [link(1), link(2), link(3), link(4)] }, true, TODAY)
				.ok
		).toBe(false);
		expect(validateArticle('blog', { ...base, links: [link(1)] }, true, TODAY).ok).toBe(false);
		expect(
			validateArticle('blog', { ...base, links: [{ label: '', url: '' }] }, true, TODAY).ok
		).toBe(true);
	});
	it('refuses half-filled and unsafe links', () => {
		expect(
			validateArticle('news', { ...base, links: [{ label: 'x', url: '' }] }, true, TODAY).ok
		).toBe(false);
		expect(
			validateArticle(
				'news',
				{ ...base, links: [{ label: '', url: 'https://example.org' }] },
				true,
				TODAY
			).ok
		).toBe(false);
		expect(
			validateArticle(
				'news',
				{ ...base, links: [{ label: 'x', url: 'javascript:alert(1)' }] },
				true,
				TODAY
			).ok
		).toBe(false);
		expect(
			validateArticle(
				'news',
				{ ...base, links: [{ label: 'x', url: 'http://example.org' }] },
				true,
				TODAY
			).ok
		).toBe(false);
		expect(
			validateArticle(
				'news',
				{ ...base, links: [{ label: 'a'.repeat(61), url: 'https://example.org' }] },
				true,
				TODAY
			).ok
		).toBe(false);
	});
});

describe('cover description', () => {
	it('is required, one line and at most 150 characters', () => {
		expect(validateCoverAlt('  Runners at the start line  ')).toEqual({
			ok: true,
			value: 'Runners at the start line'
		});
		expect(validateCoverAlt('a\nb')).toEqual({ ok: true, value: 'a b' });
		expect(validateCoverAlt('   ').ok).toBe(false);
		expect(validateCoverAlt('a'.repeat(150)).ok).toBe(true);
		expect(validateCoverAlt('a'.repeat(151)).ok).toBe(false);
		expect(validateCoverAlt('bad\u0007text').ok).toBe(false);
	});
});

describe('ids and kinds', () => {
	it('recognises them', () => {
		expect(isUuid(author)).toBe(true);
		expect(isUuid('nope')).toBe(false);
		expect(isKind('news') && isKind('blog')).toBe(true);
		expect(isKind('page')).toBe(false);
	});
});
