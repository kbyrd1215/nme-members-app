// Pure rules for events and event types (Phase 5). No database here; tested in rules.test.ts.
import { compareDates, isValidDate, normalizeTime } from '../../events/dates.js';
import { PALETTE_KEYS } from '../../events/palette.js';

export const TITLE_MAX = 120;
export const LOCATION_MAX = 200;
export const ORGANIZER_MAX = 200;
export const DESCRIPTION_MAX = 4000;
export const EXTRA_INFO_MAX = 2000;
export const WEBSITE_MAX = 500;
export const TYPE_NAME_MAX = 40;
export const EVENT_PAGE_SIZE = 25;

export type Validation<T> = { ok: true; value: T } | { ok: false; message: string };

export { PALETTE, PALETTE_KEYS, paletteColors } from '../../events/palette.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s: string): boolean => UUID.test(s);

function hasControlCharacters(s: string, allowNewlines: boolean): boolean {
	for (const ch of s) {
		const c = ch.codePointAt(0) ?? 0;
		if (allowNewlines && (c === 10 || c === 9)) continue;
		if (c < 32 || c === 127) return true;
	}
	return false;
}

const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();
const block = (s: string) => s.replace(/\r\n?/g, '\n').trim();

/** An https address only, up to WEBSITE_MAX, no embedded sign-in details. Returns the cleaned address or null. */
export function cleanHttpsUrl(input: string): string | null {
	const s = input.trim();
	if (s.length === 0 || s.length > WEBSITE_MAX) return null;
	let u: URL;
	try {
		u = new URL(s);
	} catch {
		return null;
	}
	if (u.protocol !== 'https:' || u.username || u.password || !u.hostname.includes('.')) return null;
	return u.toString();
}

// ============================================================ events
export type EventInput = {
	title: string;
	eventTypeId: string;
	startsOn: string;
	startTime: string;
	endsOn: string;
	endTime: string;
	location: string;
	organizer: string;
	description: string;
	extraInfo: string;
	websiteUrl: string;
	rsvpEnabled: boolean;
};

export type ValidEvent = {
	title: string;
	eventTypeId: string;
	startsOn: string;
	startTime: string | null;
	endsOn: string | null;
	endTime: string | null;
	location: string | null;
	organizer: string | null;
	description: string | null;
	extraInfo: string | null;
	websiteUrl: string | null;
	rsvpEnabled: boolean;
};

export function validateEvent(input: EventInput): Validation<ValidEvent> {
	const title = oneLine(input.title);
	if (!title) return { ok: false, message: 'Enter a title.' };
	if (title.length > TITLE_MAX)
		return { ok: false, message: `The title can be at most ${TITLE_MAX} characters.` };
	if (!isUuid(input.eventTypeId)) return { ok: false, message: 'Choose an event type.' };
	if (!isValidDate(input.startsOn)) return { ok: false, message: 'Enter a valid date.' };

	const startTimeRaw = input.startTime.trim();
	const endTimeRaw = input.endTime.trim();
	const endsOnRaw = input.endsOn.trim();
	const startTime = startTimeRaw ? normalizeTime(startTimeRaw) : null;
	if (startTimeRaw && !startTime) return { ok: false, message: 'Enter a valid start time.' };
	const endTime = endTimeRaw ? normalizeTime(endTimeRaw) : null;
	if (endTimeRaw && !endTime) return { ok: false, message: 'Enter a valid end time.' };
	if (endTime && !startTime)
		return {
			ok: false,
			message: 'An end time needs a start time. Leave both empty for an all-day event.'
		};
	if (endsOnRaw && !isValidDate(endsOnRaw))
		return { ok: false, message: 'Enter a valid end date.' };
	// An end date equal to the start date is the same as no end date.
	const endsOn = endsOnRaw && endsOnRaw !== input.startsOn ? endsOnRaw : null;
	if (endsOn && compareDates(endsOn, input.startsOn) < 0)
		return { ok: false, message: 'The end date cannot be before the start date.' };
	if (!endsOn && startTime && endTime && endTime < startTime)
		return { ok: false, message: 'The end time cannot be before the start time.' };

	const location = oneLine(input.location);
	const organizer = oneLine(input.organizer);
	const description = block(input.description);
	const extraInfo = block(input.extraInfo);
	if (location.length > LOCATION_MAX)
		return { ok: false, message: `The location can be at most ${LOCATION_MAX} characters.` };
	if (organizer.length > ORGANIZER_MAX)
		return {
			ok: false,
			message: `The organizer or contact can be at most ${ORGANIZER_MAX} characters.`
		};
	if (description.length > DESCRIPTION_MAX)
		return { ok: false, message: `The description can be at most ${DESCRIPTION_MAX} characters.` };
	if (extraInfo.length > EXTRA_INFO_MAX)
		return {
			ok: false,
			message: `The additional information can be at most ${EXTRA_INFO_MAX} characters.`
		};
	if (
		[title, location, organizer].some((t) => hasControlCharacters(t, false)) ||
		[description, extraInfo].some((t) => hasControlCharacters(t, true))
	) {
		return { ok: false, message: 'The text contains characters that are not allowed.' };
	}
	let websiteUrl: string | null = null;
	if (input.websiteUrl.trim()) {
		websiteUrl = cleanHttpsUrl(input.websiteUrl);
		if (!websiteUrl)
			return { ok: false, message: 'The website must be a secure address starting with https://.' };
	}
	return {
		ok: true,
		value: {
			title,
			eventTypeId: input.eventTypeId,
			startsOn: input.startsOn,
			startTime,
			endsOn,
			endTime,
			location: location || null,
			organizer: organizer || null,
			description: description || null,
			extraInfo: extraInfo || null,
			websiteUrl,
			rsvpEnabled: input.rsvpEnabled
		}
	};
}

// ============================================================ event types
export type EventTypeInput = {
	name: string;
	shortLabel: string;
	color: string;
	sortOrder: string;
	restricted: boolean;
	classificationIds: string[];
};
export type ValidEventType = {
	name: string;
	shortLabel: string;
	color: string;
	sortOrder: number;
	classificationIds: string[];
};

export function validateEventType(input: EventTypeInput): Validation<ValidEventType> {
	const name = oneLine(input.name);
	if (!name) return { ok: false, message: 'Enter a name.' };
	if (name.length > TYPE_NAME_MAX)
		return { ok: false, message: `The name can be at most ${TYPE_NAME_MAX} characters.` };
	if (hasControlCharacters(name, false))
		return { ok: false, message: 'The name contains characters that are not allowed.' };
	const shortLabel = input.shortLabel.trim().toUpperCase();
	if (!/^[A-Z0-9]{2,4}$/.test(shortLabel))
		return { ok: false, message: 'The short label must be 2 to 4 letters or digits.' };
	if (!PALETTE_KEYS.includes(input.color))
		return { ok: false, message: 'Choose a colour from the list.' };
	const order = input.sortOrder.trim() === '' ? 0 : Number(input.sortOrder);
	if (!Number.isInteger(order) || order < 0 || order > 999)
		return { ok: false, message: 'The order must be a whole number from 0 to 999.' };
	let classificationIds: string[] = [];
	if (input.restricted) {
		classificationIds = [...new Set(input.classificationIds.map((x) => x.trim()).filter(Boolean))];
		if (classificationIds.length === 0)
			return {
				ok: false,
				message:
					'Choose at least one classification, or switch the type back to visible to everyone.'
			};
		if (!classificationIds.every(isUuid))
			return { ok: false, message: 'Choose classifications from the list shown.' };
	}
	return {
		ok: true,
		value: { name, shortLabel, color: input.color, sortOrder: order, classificationIds }
	};
}

/**
 * Whether a member may see events of a type. `allowed` is the type's classification list; empty means everyone.
 * Event Managers see every type so they can administer them.
 */
export function canSeeEventType(
	viewer: { classificationId: string | null; canManage: boolean },
	allowed: readonly string[]
): boolean {
	if (viewer.canManage) return true;
	if (allowed.length === 0) return true;
	return viewer.classificationId !== null && allowed.includes(viewer.classificationId);
}

// ============================================================ administration list
export type EventWhen = 'all' | 'upcoming' | 'current' | 'past';
export type EventStatusFilter = 'all' | 'draft' | 'published';

export const parseWhen = (v: string | null | undefined): EventWhen =>
	v === 'upcoming' || v === 'current' || v === 'past' ? v : 'all';
export const parseStatusFilter = (v: string | null | undefined): EventStatusFilter =>
	v === 'draft' || v === 'published' ? v : 'all';
export function parsePage(v: string | null | undefined): number {
	const n = Number(v);
	return Number.isInteger(n) && n >= 1 && n <= 10000 ? n : 1;
}
export const optionalDate = (v: string | null | undefined): string =>
	v && isValidDate(v) ? v : '';
