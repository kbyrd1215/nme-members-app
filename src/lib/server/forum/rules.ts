// Pure validation for forum categories (Phase 8a). Tested in rules.test.ts.
export const CATEGORY_NAME_MAX = 60;
export const CATEGORY_DESCRIPTION_MAX = 200;

export type Validation<T> = { ok: true; value: T } | { ok: false; message: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s: string): boolean => UUID.test(s);

function hasControlCharacters(s: string): boolean {
	for (const ch of s) {
		const c = ch.codePointAt(0) ?? 0;
		if (c < 32 || c === 127) return true;
	}
	return false;
}

const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();

export type CategoryInput = {
	name: string;
	description: string;
	sortOrder: string;
	viewAll: boolean;
	viewClassificationIds: readonly string[];
	viewRoleIds: readonly string[];
	startRoleIds: readonly string[];
	moderateRoleIds: readonly string[];
};
export type ValidCategory = {
	name: string;
	description: string | null;
	sortOrder: number;
	viewAll: boolean;
	viewClassificationIds: string[];
	viewRoleIds: string[];
	startRoleIds: string[];
	moderateRoleIds: string[];
};

/** Keeps each id once, in order; false when something is not an id (a hand-built request). */
function ids(list: readonly string[]): string[] | null {
	const out: string[] = [];
	for (const x of list) {
		if (!isUuid(x)) return null;
		if (!out.includes(x)) out.push(x);
	}
	return out;
}

export function validateCategory(input: CategoryInput): Validation<ValidCategory> {
	const name = oneLine(input.name);
	if (!name) return { ok: false, message: 'Enter a name.' };
	if (name.length > CATEGORY_NAME_MAX)
		return { ok: false, message: `The name can be at most ${CATEGORY_NAME_MAX} characters.` };
	const description = oneLine(input.description);
	if (description.length > CATEGORY_DESCRIPTION_MAX)
		return {
			ok: false,
			message: `The description can be at most ${CATEGORY_DESCRIPTION_MAX} characters.`
		};
	if (hasControlCharacters(name) || hasControlCharacters(description))
		return { ok: false, message: 'Some text contains characters that are not allowed.' };
	const order = input.sortOrder.trim() === '' ? 0 : Number(input.sortOrder);
	if (!Number.isInteger(order) || order < 0 || order > 999)
		return { ok: false, message: 'The order must be a whole number from 0 to 999.' };
	const viewClassificationIds = ids(input.viewClassificationIds);
	const viewRoleIds = ids(input.viewRoleIds);
	const startRoleIds = ids(input.startRoleIds);
	const moderateRoleIds = ids(input.moderateRoleIds);
	if (!viewClassificationIds || !viewRoleIds || !startRoleIds || !moderateRoleIds)
		return { ok: false, message: 'Choose classifications and roles from the lists.' };
	// A category nobody can view is allowed (it is how a category is parked), but a viewing list and the "everyone" switch together make no sense.
	if (input.viewAll && (viewClassificationIds.length > 0 || viewRoleIds.length > 0))
		return {
			ok: false,
			message:
				'Either let everyone view the category, or choose the classifications and roles that may view it, not both.'
		};
	return {
		ok: true,
		value: {
			name,
			description: description === '' ? null : description,
			sortOrder: order,
			viewAll: input.viewAll,
			viewClassificationIds,
			viewRoleIds,
			startRoleIds,
			moderateRoleIds
		}
	};
}

/** One line for the administration list: who may view. Names come from the caller so this stays pure. */
export function viewSummary(c: {
	viewAll: boolean;
	classificationNames: readonly string[];
	roleNames: readonly string[];
}): string {
	if (c.viewAll) return 'Everyone who can open the forum';
	const parts = [
		...c.classificationNames.map((n) => `${n} members`),
		...c.roleNames.map((n) => `${n} role`)
	];
	return parts.length ? parts.join(', ') : 'Nobody (not visible to any member)';
}

// ============================================================ topics and posts (Phase 8b)
export { BODY_MAX, TITLE_MAX } from '../../forum/limits.js';
import { BODY_MAX, TITLE_MAX } from '../../forum/limits.js';
export const TOPICS_PAGE_SIZE = 25;
export const POSTS_PAGE_SIZE = 20;

/** Plain text: line breaks and tabs are fine, other control characters are not. Windows line breaks become \n. */
function cleanBody(raw: string): string {
	return raw.replace(/\r\n?/g, '\n').trim();
}
function hasBadControl(s: string): boolean {
	for (const ch of s) {
		const c = ch.codePointAt(0) ?? 0;
		if (c === 10 || c === 9) continue;
		if (c < 32 || c === 127) return true;
	}
	return false;
}

export function validateBody(raw: string): Validation<string> {
	const body = cleanBody(raw);
	if (!body) return { ok: false, message: 'Write something first.' };
	if (body.length > BODY_MAX)
		return {
			ok: false,
			message: `A post can be at most ${BODY_MAX} characters (this one is ${body.length}).`
		};
	if (hasBadControl(body))
		return { ok: false, message: 'The text contains characters that are not allowed.' };
	return { ok: true, value: body };
}

export function validateTitle(raw: string): Validation<string> {
	const title = oneLine(raw);
	if (!title) return { ok: false, message: 'Enter a title.' };
	if (title.length > TITLE_MAX)
		return { ok: false, message: `The title can be at most ${TITLE_MAX} characters.` };
	if (hasControlCharacters(title))
		return { ok: false, message: 'The title contains characters that are not allowed.' };
	return { ok: true, value: title };
}

export function validateNewTopic(input: {
	title: string;
	body: string;
}): Validation<{ title: string; body: string }> {
	const t = validateTitle(input.title);
	if (!t.ok) return t;
	const b = validateBody(input.body);
	if (!b.ok) return b;
	return { ok: true, value: { title: t.value, body: b.value } };
}

/** The page of a thread that holds post number n (1 based) of a topic with `total` posts, and the last page. */
export const threadPage = (n: number): number => Math.max(1, Math.ceil(n / POSTS_PAGE_SIZE));

export type PostFacts = { memberId: string; isOpening: boolean; removed: boolean };

/**
 * What a member may do with one post (decision P8-02). Editing is always allowed for the author. Deleting your own reply is
 * allowed any time; deleting your own opening post (the whole discussion) only while nobody has replied.
 * `repliesExist` must count every other post of the topic, removed ones included.
 */
export function ownPostRights(
	viewerId: string,
	post: PostFacts,
	repliesExist: boolean
): { canEdit: boolean; canDelete: boolean } {
	const own = post.memberId === viewerId && !post.removed;
	return { canEdit: own, canDelete: own && (!post.isOpening || !repliesExist) };
}

export const SEARCH_MAX = 100;
export const SEARCH_PAGE_SIZE = 25;

/** The words a member typed into the search box, tidied. Null when there is nothing to search for. The text is only ever passed as a parameter. */
export function cleanSearch(raw: string): string | null {
	let out = '';
	for (const ch of raw) {
		const c = ch.codePointAt(0) ?? 0;
		out += c < 32 || c === 127 ? ' ' : ch;
	}
	const q = out.replace(/\s+/g, ' ').trim().slice(0, SEARCH_MAX);
	return q === '' ? null : q;
}

/** A page number from a query string: a whole number of 1 or more, otherwise 1. */
export function pageNumber(raw: string | null): number {
	const n = Number(raw);
	return Number.isInteger(n) && n > 0 && n < 100000 ? n : 1;
}
