// Pure rules for articles (Phase 9b). Tested in rules.test.ts.
import { clubToday, compareDates, isValidDate } from '../../events/dates.js';
import { safeHttpsUrl } from '../../content/format.js';
import {
	bodyMax,
	COVER_ALT_MAX,
	EXCERPT_MAX,
	LINK_LABEL_MAX,
	MAX_LINKS,
	TITLE_MAX,
	type ArticleKind
} from '../../content/limits.js';

export type Validation<T> = { ok: true; value: T } | { ok: false; message: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s: string): boolean => UUID.test(s);
export const isKind = (s: string): s is ArticleKind => s === 'news' || s === 'blog';

function hasControlCharacters(s: string, allowNewlines = false): boolean {
	for (const ch of s) {
		const c = ch.codePointAt(0) ?? 0;
		if (allowNewlines && (c === 10 || c === 9)) continue;
		if (c < 32 || c === 127) return true;
	}
	return false;
}

const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();
const block = (s: string) => s.replace(/\r\n?/g, '\n').trim();

export type LinkInput = { label: string; url: string };
export type ArticleInput = {
	title: string;
	excerpt: string;
	body: string;
	authorId: string;
	publishedOn: string;
	links: LinkInput[];
};
export type ValidArticle = {
	title: string;
	excerpt: string | null;
	body: string;
	authorId: string;
	publishedOn: string | null;
	links: { label: string; url: string }[];
};

/**
 * `publishing` is true when the article is being published (or is already published): then the text is required.
 * A draft only needs a title. The date is optional; it may not be in the future.
 */
export function validateArticle(
	kind: ArticleKind,
	input: ArticleInput,
	publishing: boolean,
	today: string = clubToday()
): Validation<ValidArticle> {
	const title = oneLine(input.title);
	const excerpt = block(input.excerpt);
	const body = block(input.body);
	if (title === '') return { ok: false, message: 'Enter a title.' };
	if (title.length > TITLE_MAX)
		return { ok: false, message: `The title can be up to ${TITLE_MAX} characters.` };
	if (excerpt.length > EXCERPT_MAX)
		return { ok: false, message: `The excerpt can be up to ${EXCERPT_MAX} characters.` };
	if (body.length > bodyMax(kind))
		return {
			ok: false,
			message: `The text can be up to ${bodyMax(kind).toLocaleString('en-US')} characters for ${kind === 'news' ? 'a News item' : 'a Blog post'}.`
		};
	if (publishing && body === '') return { ok: false, message: 'Enter the text before publishing.' };
	if (
		hasControlCharacters(title) ||
		hasControlCharacters(excerpt, true) ||
		hasControlCharacters(body, true)
	)
		return { ok: false, message: 'Some text contains characters that are not allowed.' };
	if (!isUuid(input.authorId)) return { ok: false, message: 'Choose the author.' };
	let publishedOn: string | null = null;
	if (input.publishedOn.trim() !== '') {
		if (!isValidDate(input.publishedOn.trim()))
			return { ok: false, message: 'Enter a valid publication date.' };
		publishedOn = input.publishedOn.trim();
		if (compareDates(publishedOn, today) > 0)
			return { ok: false, message: 'The publication date cannot be in the future.' };
	}
	const links: { label: string; url: string }[] = [];
	for (const l of input.links) {
		const label = oneLine(l.label);
		const rawUrl = l.url.trim();
		if (label === '' && rawUrl === '') continue;
		if (kind !== 'news') return { ok: false, message: 'Only News items can have links.' };
		if (label === '' || rawUrl === '')
			return { ok: false, message: 'Each link needs both a label and an address.' };
		if (label.length > LINK_LABEL_MAX)
			return { ok: false, message: `A link label can be up to ${LINK_LABEL_MAX} characters.` };
		if (hasControlCharacters(label))
			return { ok: false, message: 'Some text contains characters that are not allowed.' };
		const url = safeHttpsUrl(rawUrl);
		if (!url)
			return {
				ok: false,
				message: 'A link address must be a full address starting with https://.'
			};
		links.push({ label, url });
	}
	if (links.length > MAX_LINKS)
		return { ok: false, message: `A News item can have up to ${MAX_LINKS} links.` };
	return {
		ok: true,
		value: { title, excerpt: excerpt || null, body, authorId: input.authorId, publishedOn, links }
	};
}

/** The description of a cover photograph, for people who cannot see it. Required; one line; up to COVER_ALT_MAX characters. */
export function validateCoverAlt(raw: string): Validation<string> {
	const alt = oneLine(raw);
	if (alt === '')
		return {
			ok: false,
			message: 'Describe the picture in a few words, for people who cannot see it.'
		};
	if (alt.length > COVER_ALT_MAX)
		return { ok: false, message: `The description can be up to ${COVER_ALT_MAX} characters.` };
	if (hasControlCharacters(alt))
		return { ok: false, message: 'Some text contains characters that are not allowed.' };
	return { ok: true, value: alt };
}
