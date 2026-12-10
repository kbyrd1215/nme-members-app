// Pure rules for dashboard quotes (Phase 4b). Used by the administration screens and by the bulk-import script.
export const QUOTE_TEXT_MAX = 300;
export const QUOTE_AUTHOR_MAX = 100;
export const QUOTE_PAGE_SIZE = 25;

export type QuoteInput = { text: string; author: string };
export type ValidQuote = { text: string; author: string | null };
export type QuoteValidation = { ok: true; value: ValidQuote } | { ok: false; message: string };

function hasControlCharacters(s: string): boolean {
	for (const ch of s) {
		const c = ch.codePointAt(0) ?? 0;
		if (c < 32 || c === 127) return true;
	}
	return false;
}

/** Quotes are one paragraph of plain text: runs of spaces and line breaks become a single space. */
export function tidy(s: string): string {
	return s.replace(/\s+/g, ' ').trim();
}

export function validateQuote(input: QuoteInput): QuoteValidation {
	const text = tidy(input.text);
	const author = tidy(input.author);
	if (!text) return { ok: false, message: 'Enter the quote text.' };
	if (text.length > QUOTE_TEXT_MAX)
		return { ok: false, message: `The quote can be at most ${QUOTE_TEXT_MAX} characters.` };
	if (author.length > QUOTE_AUTHOR_MAX)
		return { ok: false, message: `The author can be at most ${QUOTE_AUTHOR_MAX} characters.` };
	if (hasControlCharacters(text) || hasControlCharacters(author))
		return { ok: false, message: 'The text contains characters that are not allowed.' };
	return { ok: true, value: { text, author: author || null } };
}

/** Key used to spot the same quote twice (ignores case and spacing). */
export function quoteKey(text: string): string {
	return tidy(text).toLowerCase();
}
