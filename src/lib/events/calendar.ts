// Calendar arithmetic for the member pages. Pure and browser-safe. Weeks start on Sunday (US convention).
import {
	addDays,
	compareDates,
	daysBetween,
	isFinished,
	isValidDate,
	lastDay,
	type ClubNow
} from './dates.js';

export type MonthRef = { year: number; month: number }; // month is 1 to 12

const MONTH_NAMES = [
	'January',
	'February',
	'March',
	'April',
	'May',
	'June',
	'July',
	'August',
	'September',
	'October',
	'November',
	'December'
];
export const monthName = (m: number): string => MONTH_NAMES[m - 1] ?? '';
export const WEEKDAYS = [
	'Sunday',
	'Monday',
	'Tuesday',
	'Wednesday',
	'Thursday',
	'Friday',
	'Saturday'
] as const;

const pad = (n: number) => String(n).padStart(2, '0');
export const monthKey = (m: MonthRef): string => `${m.year}-${pad(m.month)}`;
export const monthTitle = (m: MonthRef): string => `${monthName(m.month)} ${m.year}`;

/** Reads ?month=YYYY-MM. Anything else (or a year outside 2000 to 2100) falls back to the month containing `today`. */
export function parseMonth(param: string | null | undefined, today: string): MonthRef {
	const fallback = { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) };
	const m = /^(\d{4})-(\d{2})$/.exec((param ?? '').trim());
	if (!m) return fallback;
	const year = Number(m[1]);
	const month = Number(m[2]);
	if (year < 2000 || year > 2100 || month < 1 || month > 12) return fallback;
	return { year, month };
}

export function shiftMonth(m: MonthRef, delta: number): MonthRef {
	const index = m.year * 12 + (m.month - 1) + delta;
	return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export const monthInRange = (m: MonthRef): boolean => m.year >= 2000 && m.year <= 2100;

export function firstOfMonth(m: MonthRef): string {
	return `${m.year}-${pad(m.month)}-01`;
}

export function lastOfMonth(m: MonthRef): string {
	return addDays(firstOfMonth(shiftMonth(m, 1)), -1);
}

/** 0 = Sunday. */
export function dayOfWeek(date: string): number {
	if (!isValidDate(date)) throw new Error('Invalid date');
	return new Date(
		Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)))
	).getUTCDay();
}

export type GridDay = { date: string; inMonth: boolean };

/** Whole weeks (Sunday to Saturday) covering the month; 4 to 6 rows. */
export function monthGrid(m: MonthRef): GridDay[][] {
	const first = firstOfMonth(m);
	const last = lastOfMonth(m);
	const start = addDays(first, -dayOfWeek(first));
	const end = addDays(last, 6 - dayOfWeek(last));
	const weeks: GridDay[][] = [];
	for (let d = start; compareDates(d, end) <= 0; d = addDays(d, 7)) {
		weeks.push(
			Array.from({ length: 7 }, (_, i) => {
				const date = addDays(d, i);
				return { date, inMonth: date.slice(0, 7) === monthKey(m) };
			})
		);
	}
	return weeks;
}

export type CalendarEvent = {
	id: string;
	startsOn: string;
	endsOn: string | null;
	startTime: string | null;
};

/** Whether the event covers the date. */
export const coversDate = (e: CalendarEvent, date: string): boolean =>
	compareDates(e.startsOn, date) <= 0 && compareDates(lastDay(e), date) >= 0;

/** Events on each date between from and to, all-day first, then by start time, then by id for a stable order. */
export function eventsByDay<T extends CalendarEvent>(
	events: readonly T[],
	from: string,
	to: string
): Map<string, T[]> {
	const out = new Map<string, T[]>();
	const total = daysBetween(from, to);
	for (let i = 0; i <= total; i++) out.set(addDays(from, i), []);
	for (const e of events) {
		const start = compareDates(e.startsOn, from) < 0 ? from : e.startsOn;
		const end = compareDates(lastDay(e), to) > 0 ? to : lastDay(e);
		for (let d = start; compareDates(d, end) <= 0; d = addDays(d, 1)) out.get(d)?.push(e);
	}
	for (const list of out.values()) {
		list.sort(
			(a, b) => (a.startTime ?? '').localeCompare(b.startTime ?? '') || a.id.localeCompare(b.id)
		);
	}
	return out;
}

export const MAX_CHIPS_PER_DAY = 3;

/** The chips shown in a grid cell and how many more are behind "+N more". */
export function splitChips<T>(
	list: readonly T[],
	max: number = MAX_CHIPS_PER_DAY
): { shown: T[]; more: number } {
	return list.length <= max
		? { shown: [...list], more: 0 }
		: { shown: list.slice(0, max), more: list.length - max };
}

export type CalendarView = 'auto' | 'grid' | 'agenda';
export function parseView(param: string | null | undefined): CalendarView {
	return param === 'grid' || param === 'agenda' ? param : 'auto';
}

/** RSVP is open until the event finishes: the end of its last day, or its end time on that day (Central Time). */
export const rsvpOpen = (
	e: { startsOn: string; endsOn: string | null; endTime: string | null; rsvpEnabled: boolean },
	now: ClubNow
): boolean => e.rsvpEnabled && !isFinished(e, now);

export type RsvpChoice = 'going' | 'maybe' | 'not_going';
export const RSVP_LABELS: Record<RsvpChoice, string> = {
	going: 'Going',
	maybe: 'Maybe',
	not_going: 'Can’t go'
};
export const isRsvpChoice = (s: string): s is RsvpChoice =>
	s === 'going' || s === 'maybe' || s === 'not_going';
