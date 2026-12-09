// Pure rules for notifications (Phase 4a). No database here; tested in rules.test.ts.
import type { AudienceMode } from '../db/identity-schema.js';

export const TITLE_MAX = 120;
export const BODY_MAX = 2000;
export const MAX_SELECTED_MEMBERS = 500;
export const NOTIFICATION_PAGE_SIZE = 20;

export type NotificationInput = {
	title: string;
	body: string;
	mode: string;
	classificationIds: string[];
	roleIds: string[];
	memberIds: string[];
};
export type ValidNotification = {
	title: string;
	body: string;
	mode: AudienceMode;
	classificationIds: string[];
	roleIds: string[];
	memberIds: string[];
};
export type Validation<T> = { ok: true; value: T } | { ok: false; message: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Line breaks are kept; every other control character is refused. */
function hasBadControlCharacters(s: string): boolean {
	for (const ch of s) {
		const c = ch.codePointAt(0) ?? 0;
		if ((c < 32 && c !== 10 && c !== 9) || c === 127) return true;
	}
	return false;
}

export function cleanBlock(s: string): string {
	return s.replace(/\r\n?/g, '\n').trim();
}

function ids(list: string[]): string[] | null {
	const out = [...new Set(list.map((x) => x.trim()).filter(Boolean))];
	return out.every((x) => UUID.test(x)) ? out : null;
}

export function validateNotification(input: NotificationInput): Validation<ValidNotification> {
	const title = cleanBlock(input.title).replace(/\s+/g, ' ');
	const body = cleanBlock(input.body);
	if (!title) return { ok: false, message: 'Enter a title.' };
	if (title.length > TITLE_MAX)
		return { ok: false, message: `The title can be at most ${TITLE_MAX} characters.` };
	if (!body) return { ok: false, message: 'Enter a message.' };
	if (body.length > BODY_MAX)
		return { ok: false, message: `The message can be at most ${BODY_MAX} characters.` };
	if (hasBadControlCharacters(title) || hasBadControlCharacters(body))
		return { ok: false, message: 'The text contains characters that are not allowed.' };
	const mode = input.mode;
	if (mode !== 'all' && mode !== 'groups' && mode !== 'members')
		return { ok: false, message: 'Choose who should receive it.' };
	const classificationIds = ids(input.classificationIds);
	const roleIds = ids(input.roleIds);
	const memberIds = ids(input.memberIds);
	if (!classificationIds || !roleIds || !memberIds)
		return { ok: false, message: 'Choose recipients from the lists shown.' };
	if (mode === 'all')
		return {
			ok: true,
			value: { title, body, mode, classificationIds: [], roleIds: [], memberIds: [] }
		};
	if (mode === 'groups') {
		if (classificationIds.length + roleIds.length === 0)
			return { ok: false, message: 'Choose at least one classification or role.' };
		return { ok: true, value: { title, body, mode, classificationIds, roleIds, memberIds: [] } };
	}
	if (memberIds.length === 0) return { ok: false, message: 'Choose at least one member.' };
	if (memberIds.length > MAX_SELECTED_MEMBERS)
		return {
			ok: false,
			message: `Choose at most ${MAX_SELECTED_MEMBERS} members, or use a group.`
		};
	return { ok: true, value: { title, body, mode, classificationIds: [], roleIds: [], memberIds } };
}

/** Title and message for an edit (the audience cannot change after sending). */
export function validateEdit(input: {
	title: string;
	body: string;
}): Validation<{ title: string; body: string }> {
	const r = validateNotification({
		...input,
		mode: 'all',
		classificationIds: [],
		roleIds: [],
		memberIds: []
	});
	return r.ok ? { ok: true, value: { title: r.value.title, body: r.value.body } } : r;
}

export type InboxFilter = 'all' | 'unread' | 'read';
export function parseFilter(v: string | null | undefined): InboxFilter {
	return v === 'unread' || v === 'read' ? v : 'all';
}
export function parsePage(v: string | null | undefined): number {
	const n = Number(v);
	return Number.isInteger(n) && n >= 1 && n <= 10000 ? n : 1;
}

// The header indicator helpers live in a browser-safe file; re-exported here so the rules and their tests stay together.
export { unreadBadge, unreadLabel } from '../../ui/unread.js';
