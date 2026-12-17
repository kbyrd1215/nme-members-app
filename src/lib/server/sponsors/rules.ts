// Pure rules for sponsors (Phase 9a). Tested in rules.test.ts.
import { DESCRIPTION_MAX, NAME_MAX, NOTES_MAX } from '../../sponsors/limits.js';
import { cleanHttpsUrl } from '../events/rules.js';

export { DESCRIPTION_MAX, NAME_MAX, NOTES_MAX };
export type Validation<T> = { ok: true; value: T } | { ok: false; message: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s: string): boolean => UUID.test(s);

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

export type SponsorInput = { name: string; description: string; websiteUrl: string; notes: string };
export type ValidSponsor = {
	name: string;
	description: string;
	websiteUrl: string | null;
	notes: string | null;
};

export function validateSponsor(input: SponsorInput): Validation<ValidSponsor> {
	const name = oneLine(input.name);
	const description = block(input.description);
	const notes = block(input.notes);
	if (name === '') return { ok: false, message: 'Enter the sponsor name.' };
	if (name.length > NAME_MAX)
		return { ok: false, message: `The name can be up to ${NAME_MAX} characters.` };
	if (description.length > DESCRIPTION_MAX)
		return { ok: false, message: `The description can be up to ${DESCRIPTION_MAX} characters.` };
	if (notes.length > NOTES_MAX)
		return { ok: false, message: `The internal notes can be up to ${NOTES_MAX} characters.` };
	if (
		hasControlCharacters(name) ||
		hasControlCharacters(description, true) ||
		hasControlCharacters(notes, true)
	)
		return { ok: false, message: 'Some text contains characters that are not allowed.' };
	let websiteUrl: string | null = null;
	if (input.websiteUrl.trim() !== '') {
		websiteUrl = cleanHttpsUrl(input.websiteUrl);
		if (!websiteUrl)
			return { ok: false, message: 'The website must be a full address starting with https://.' };
	}
	return { ok: true, value: { name, description, websiteUrl, notes: notes || null } };
}

/** The first bytes of every PNG file. The content type a client claims is not trusted. */
export function looksLikePng(bytes: Uint8Array): boolean {
	const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
	return bytes.length >= sig.length && sig.every((b, i) => bytes[i] === b);
}

/** A short version of a description for the card: whole words, ending with an ellipsis when cut. */
export function cardText(description: string, max = 120): string {
	const t = description.replace(/\s+/g, ' ').trim();
	if (t.length <= max) return t;
	const cut = t.slice(0, max);
	const space = cut.lastIndexOf(' ');
	return `${(space > max / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/** The new order after moving one sponsor one place. Ids not found, or moves past an end, leave the order as it is. */
export function movedOrder(ids: readonly string[], id: string, direction: 'up' | 'down'): string[] {
	const out = [...ids];
	const i = out.indexOf(id);
	if (i < 0) return out;
	const j = direction === 'up' ? i - 1 : i + 1;
	if (j < 0 || j >= out.length) return out;
	[out[i], out[j]] = [out[j], out[i]];
	return out;
}
