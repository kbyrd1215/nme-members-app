// Date and clock-time helpers for events (Phase 5). Pure. Dates are "YYYY-MM-DD" and times "HH:MM" strings, exactly as stored.
// Every event is in Central Time, so no time zone is stored; the zone is only used to decide what "today" is.
export const CLUB_TIME_ZONE = 'America/Chicago';

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/;

export function isValidDate(s: string): boolean {
	const m = DATE.exec(s);
	if (!m) return false;
	const y = Number(m[1]);
	const mo = Number(m[2]);
	const d = Number(m[3]);
	if (y < 2000 || y > 2100) return false;
	const dt = new Date(Date.UTC(y, mo - 1, d));
	return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

/** Accepts "HH:MM" (what a time field sends) and the database's "HH:MM:SS"; returns "HH:MM", or null if invalid. */
export function normalizeTime(s: string): string | null {
	const m = TIME.exec(s);
	return m ? `${m[1]}:${m[2]}` : null;
}

/** Plain string comparison works because the format is fixed width. */
export const compareDates = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

export function addDays(date: string, days: number): string {
	const m = DATE.exec(date);
	if (!m) throw new Error('Invalid date');
	const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + days));
	return dt.toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
	const a = DATE.exec(from);
	const b = DATE.exec(to);
	if (!a || !b) throw new Error('Invalid date');
	return Math.round(
		(Date.UTC(Number(b[1]), Number(b[2]) - 1, Number(b[3])) -
			Date.UTC(Number(a[1]), Number(a[2]) - 1, Number(a[3]))) /
			86400000
	);
}

/** Today's date in Central Time, using the runtime's built-in time zone support. */
export function clubToday(now: Date = new Date()): string {
	const parts = new Intl.DateTimeFormat('en-US', {
		timeZone: CLUB_TIME_ZONE,
		year: 'numeric',
		month: '2-digit',
		day: '2-digit'
	}).formatToParts(now);
	const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
	return `${get('year')}-${get('month')}-${get('day')}`;
}

export type ClubNow = { date: string; time: string };

/** The current date and 24-hour time ("HH:MM") in Central Time. */
export function clubNow(now: Date = new Date()): ClubNow {
	const parts = new Intl.DateTimeFormat('en-US', {
		timeZone: CLUB_TIME_ZONE,
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
		hour: '2-digit',
		minute: '2-digit',
		hourCycle: 'h23'
	}).formatToParts(now);
	const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
	return {
		date: `${get('year')}-${get('month')}-${get('day')}`,
		time: `${get('hour')}:${get('minute')}`
	};
}

export type EventDates = { startsOn: string; endsOn: string | null };
export type EventStatus = 'upcoming' | 'current' | 'past';

/** The last day an event covers. */
export const lastDay = (e: EventDates): string => e.endsOn ?? e.startsOn;

/**
 * An event has finished once its last day is over, or, on its last day, once its end time has passed.
 * With no end time it is treated as lasting until the end of its last day (we do not guess a length).
 */
export function isFinished(e: EventDates & { endTime: string | null }, now: ClubNow): boolean {
	const c = compareDates(lastDay(e), now.date);
	if (c < 0) return true;
	if (c > 0) return false;
	const end = e.endTime ? normalizeTime(e.endTime) : null;
	return end !== null && end <= now.time;
}

export function eventStatus(e: EventDates, today: string): EventStatus {
	if (compareDates(lastDay(e), today) < 0) return 'past';
	if (compareDates(e.startsOn, today) > 0) return 'upcoming';
	return 'current';
}

function formatTime(t: string): string {
	const n = normalizeTime(t);
	if (!n) return t;
	const h = Number(n.slice(0, 2));
	const suffix = h >= 12 ? 'PM' : 'AM';
	const h12 = h % 12 === 0 ? 12 : h % 12;
	return `${h12}:${n.slice(3)} ${suffix}`;
}

export function formatTimeRange(start: string | null, end: string | null): string {
	if (!start) return 'All day';
	return end ? `${formatTime(start)} – ${formatTime(end)}` : formatTime(start);
}

const MONTHS = [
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
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "Saturday, March 14, 2027". */
export function formatDateLong(date: string): string {
	const m = DATE.exec(date);
	if (!m) return date;
	const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
	return `${WEEKDAYS[dt.getUTCDay()]}, ${MONTHS[dt.getUTCMonth()]} ${Number(m[3])}, ${m[1]}`;
}

/** "Mar 14, 2027" or "Mar 14 – Mar 16, 2027" for a multi-day event. */
export function formatDateRange(e: EventDates): string {
	const short = (d: string) => {
		const m = DATE.exec(d);
		return m ? `${MONTHS[Number(m[2]) - 1].slice(0, 3)} ${Number(m[3])}` : d;
	};
	const year = e.startsOn.slice(0, 4);
	if (!e.endsOn || e.endsOn === e.startsOn) return `${short(e.startsOn)}, ${year}`;
	const endYear = e.endsOn.slice(0, 4);
	return endYear === year
		? `${short(e.startsOn)} – ${short(e.endsOn)}, ${year}`
		: `${short(e.startsOn)}, ${year} – ${short(e.endsOn)}, ${endYear}`;
}
