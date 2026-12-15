// Browser-safe race rules (Phase 7b): what "started" means, finish-time display, and form shapes. Pure; tested in rules.test.ts.
import { compareDates } from '../events/dates.js';

export const RACE_PAGE_SIZE = 25;
export const DISTANCE_MAX = 40;
export const RESULT_MAX = 100;
export const COMMENTS_MAX = 500;

/** Suggestions for the distance field. Members may type anything; values already used by members are offered as well. */
export const DISTANCE_SUGGESTIONS = [
	'5K',
	'10K',
	'15K',
	'10 miles',
	'Half marathon',
	'Marathon',
	'50K',
	'50 miles',
	'100K',
	'100 miles',
	'Sprint triathlon',
	'Olympic triathlon',
	'Half Ironman',
	'Ironman'
] as const;

/** A race has started on its first day (Central Time "today" is passed in). From then it is Completed and takes results. */
export const hasStarted = (startsOn: string, today: string): boolean =>
	compareDates(startsOn, today) <= 0;

/** Started, but a later last day is still to come. */
export const isInProgress = (
	r: { startsOn: string; endsOn: string | null },
	today: string
): boolean =>
	hasStarted(r.startsOn, today) && r.endsOn !== null && compareDates(r.endsOn, today) > 0;

/** 3725 -> "1:02:05". */
export function formatFinish(seconds: number): string {
	const h = Math.floor(seconds / 3600);
	const m = Math.floor((seconds % 3600) / 60);
	const s = seconds % 60;
	return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** For the form: null -> empty fields. */
export function finishParts(seconds: number | null): { h: string; m: string; s: string } {
	if (seconds === null) return { h: '', m: '', s: '' };
	return {
		h: String(Math.floor(seconds / 3600)),
		m: String(Math.floor((seconds % 3600) / 60)),
		s: String(seconds % 60)
	};
}

export type EntryFormValues = {
	distance: string;
	h: string;
	m: string;
	s: string;
	result: string;
	comments: string;
};
export const emptyEntryForm = (): EntryFormValues => ({
	distance: '',
	h: '',
	m: '',
	s: '',
	result: '',
	comments: ''
});

export type RaceFormValues = {
	name: string;
	raceTypeId: string;
	startsOn: string;
	endsOn: string;
	location: string;
	websiteUrl: string;
};
export const emptyRaceForm = (raceTypeId = ''): RaceFormValues => ({
	name: '',
	raceTypeId,
	startsOn: '',
	endsOn: '',
	location: '',
	websiteUrl: ''
});
