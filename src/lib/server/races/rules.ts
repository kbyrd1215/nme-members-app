// Pure rules for races and race types (Phase 7). No database here; tested in rules.test.ts.
import { compareDates, isValidDate } from '../../events/dates.js';
import { PALETTE_KEYS } from '../../events/palette.js';
import { COMMENTS_MAX, DISTANCE_MAX, RESULT_MAX, hasStarted } from '../../races/rules.js';
import { cleanHttpsUrl } from '../events/rules.js';

export const RACE_TYPE_NAME_MAX = 40;
export const RACE_NAME_MAX = 120;
export const RACE_LOCATION_MAX = 120;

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

// ============================================================ race types
export type RaceTypeInput = { name: string; shortLabel: string; color: string; sortOrder: string };
export type ValidRaceType = { name: string; shortLabel: string; color: string; sortOrder: number };

export function validateRaceType(input: RaceTypeInput): Validation<ValidRaceType> {
	const name = oneLine(input.name);
	if (!name) return { ok: false, message: 'Enter a name.' };
	if (name.length > RACE_TYPE_NAME_MAX)
		return { ok: false, message: `The name can be at most ${RACE_TYPE_NAME_MAX} characters.` };
	if (hasControlCharacters(name))
		return { ok: false, message: 'The name contains characters that are not allowed.' };
	const shortLabel = input.shortLabel.trim().toUpperCase();
	if (!/^[A-Z0-9]{2,4}$/.test(shortLabel))
		return { ok: false, message: 'The short label must be 2 to 4 letters or digits.' };
	if (!PALETTE_KEYS.includes(input.color))
		return { ok: false, message: 'Choose a colour from the list.' };
	const order = input.sortOrder.trim() === '' ? 0 : Number(input.sortOrder);
	if (!Number.isInteger(order) || order < 0 || order > 999)
		return { ok: false, message: 'The order must be a whole number from 0 to 999.' };
	return { ok: true, value: { name, shortLabel, color: input.color, sortOrder: order } };
}

// ============================================================ races
export type RaceInput = {
	name: string;
	raceTypeId: string;
	startsOn: string;
	endsOn: string;
	location: string;
	websiteUrl: string;
};
export type ValidRace = {
	name: string;
	raceTypeId: string;
	startsOn: string;
	endsOn: string | null;
	location: string | null;
	websiteUrl: string | null;
};

export function validateRace(input: RaceInput): Validation<ValidRace> {
	const name = oneLine(input.name);
	if (!name) return { ok: false, message: 'Enter the name of the race.' };
	if (name.length > RACE_NAME_MAX)
		return { ok: false, message: `The name can be at most ${RACE_NAME_MAX} characters.` };
	const location = oneLine(input.location);
	if (location.length > RACE_LOCATION_MAX)
		return { ok: false, message: `The location can be at most ${RACE_LOCATION_MAX} characters.` };
	if ([name, location].some((t) => hasControlCharacters(t)))
		return { ok: false, message: 'Some text contains characters that are not allowed.' };
	if (!isUuid(input.raceTypeId)) return { ok: false, message: 'Choose a race type.' };
	if (!isValidDate(input.startsOn))
		return { ok: false, message: 'Enter the first day of the race.' };
	let endsOn: string | null = null;
	if (input.endsOn.trim() !== '') {
		if (!isValidDate(input.endsOn))
			return { ok: false, message: 'The last day is not a valid date.' };
		const c = compareDates(input.endsOn, input.startsOn);
		if (c < 0) return { ok: false, message: 'The last day cannot be before the first day.' };
		if (c > 0) endsOn = input.endsOn;
	}
	let websiteUrl: string | null = null;
	if (input.websiteUrl.trim() !== '') {
		websiteUrl = cleanHttpsUrl(input.websiteUrl);
		if (!websiteUrl)
			return { ok: false, message: 'The website must be a full address starting with https://.' };
	}
	return {
		ok: true,
		value: {
			name,
			raceTypeId: input.raceTypeId,
			startsOn: input.startsOn,
			endsOn,
			location: location || null,
			websiteUrl
		}
	};
}

// ============================================================ entries
export type EntryInput = {
	distance: string;
	h: string;
	m: string;
	s: string;
	result: string;
	comments: string;
};
export type ValidEntry = {
	distance: string | null;
	finishSeconds: number | null;
	result: string | null;
	comments: string | null;
};

function wholeNumber(s: string, max: number): number | null {
	if (!/^\d{1,3}$/.test(s.trim())) return null;
	const n = Number(s);
	return n <= max ? n : null;
}

/** Hours, minutes and seconds to total seconds. All empty -> null (no time). Blank parts count as 0 when any part is given. */
export function parseFinish(h: string, m: string, s: string): Validation<number | null> {
	if ([h, m, s].every((x) => x.trim() === '')) return { ok: true, value: null };
	const hh = h.trim() === '' ? 0 : wholeNumber(h, 99);
	const mm = m.trim() === '' ? 0 : wholeNumber(m, 59);
	const ss = s.trim() === '' ? 0 : wholeNumber(s, 59);
	if (hh === null || mm === null || ss === null)
		return {
			ok: false,
			message: 'The finish time needs whole numbers: hours 0 to 99, minutes and seconds 0 to 59.'
		};
	const total = hh * 3600 + mm * 60 + ss;
	if (total === 0)
		return {
			ok: false,
			message: 'The finish time cannot be zero. Leave it empty if you do not have one.'
		};
	return { ok: true, value: total };
}

/** `started` says whether the race has begun; a finish time and a result are accepted only then. */
export function validateEntry(input: EntryInput, started: boolean): Validation<ValidEntry> {
	const distance = oneLine(input.distance);
	const result = oneLine(input.result);
	const comments = input.comments.replace(/\r\n?/g, '\n').trim();
	if (distance.length > DISTANCE_MAX)
		return { ok: false, message: `The distance can be at most ${DISTANCE_MAX} characters.` };
	if (result.length > RESULT_MAX)
		return { ok: false, message: `The result can be at most ${RESULT_MAX} characters.` };
	if (comments.length > COMMENTS_MAX)
		return { ok: false, message: `The comments can be at most ${COMMENTS_MAX} characters.` };
	if (
		[distance, result].some((t) => hasControlCharacters(t)) ||
		hasControlCharacters(comments, true)
	)
		return { ok: false, message: 'Some text contains characters that are not allowed.' };
	const finish = parseFinish(input.h, input.m, input.s);
	if (!finish.ok) return finish;
	if (!started && (finish.value !== null || result))
		return {
			ok: false,
			message: 'A finish time and a result can be added once the race has started.'
		};
	return {
		ok: true,
		value: {
			distance: distance || null,
			finishSeconds: finish.value,
			result: result || null,
			comments: comments || null
		}
	};
}

export { hasStarted };

// ============================================================ similar races (for the "join instead" suggestions)
const GENERIC = new Set([
	'race',
	'run',
	'annual',
	'half',
	'marathon',
	'road',
	'trail',
	'miles',
	'mile',
	'the',
	'and',
	'for',
	'club'
]);
const words = (s: string) =>
	s
		.toLowerCase()
		.split(/[^a-z0-9]+/)
		.filter((w) => w.length >= 4 && !GENERIC.has(w));
const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');

export type RaceLike = { name: string; startsOn: string; endsOn: string | null };

const lastDayOf = (r: RaceLike) => r.endsOn ?? r.startsOn;

/** 2 = same year and a similar name, 1 = the dates overlap, 0 = not similar. Only suggests; never blocks. */
export function similarity(a: RaceLike, b: RaceLike): 0 | 1 | 2 {
	const sameYear = a.startsOn.slice(0, 4) === b.startsOn.slice(0, 4);
	if (sameYear) {
		const x = squash(a.name);
		const y = squash(b.name);
		if (
			x &&
			y &&
			(x === y || (Math.min(x.length, y.length) >= 4 && (x.includes(y) || y.includes(x))))
		)
			return 2;
		const wa = new Set(words(a.name));
		if (words(b.name).some((w) => wa.has(w))) return 2;
	}
	if (compareDates(a.startsOn, lastDayOf(b)) <= 0 && compareDates(b.startsOn, lastDayOf(a)) <= 0)
		return 1;
	return 0;
}

export function similarRaces<T extends RaceLike>(
	candidate: RaceLike,
	existing: readonly T[],
	limit = 5
): T[] {
	return existing
		.map((r) => ({ r, score: similarity(candidate, r) }))
		.filter((x) => x.score > 0)
		.sort((p, q) => q.score - p.score || compareDates(p.r.startsOn, q.r.startsOn))
		.slice(0, limit)
		.map((x) => x.r);
}

// ============================================================ who may do what (pure, so the rules are tested without a database)
export type RaceActorRights = { memberId: string; canManage: boolean };

export const canEditRace = (a: RaceActorRights, race: { createdBy: string }): boolean =>
	a.canManage || race.createdBy === a.memberId;

/** A creator may delete only a race nobody else has entered and that has no photographs; a manager may delete any race. */
export function canDeleteRace(
	a: RaceActorRights,
	race: { createdBy: string },
	facts: { otherEntries: number; photos: number }
): boolean {
	if (a.canManage) return true;
	return race.createdBy === a.memberId && facts.otherEntries === 0 && facts.photos === 0;
}
