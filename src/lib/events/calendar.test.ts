import { describe, expect, it } from 'vitest';
import {
	coversDate,
	dayOfWeek,
	eventsByDay,
	isRsvpChoice,
	lastOfMonth,
	monthGrid,
	parseMonth,
	parseView,
	rsvpOpen,
	shiftMonth,
	splitChips
} from './calendar';

describe('month navigation', () => {
	it('reads ?month and falls back to the current month for anything odd', () => {
		expect(parseMonth('2026-03', '2026-12-10')).toEqual({ year: 2026, month: 3 });
		for (const bad of [
			null,
			'',
			'2026-13',
			'2026-00',
			'1999-05',
			'2101-01',
			'abc',
			'2026-3',
			'2026-03-01'
		]) {
			expect(parseMonth(bad, '2026-12-10')).toEqual({ year: 2026, month: 12 });
		}
	});
	it('moves across year boundaries', () => {
		expect(shiftMonth({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
		expect(shiftMonth({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 });
		expect(shiftMonth({ year: 2026, month: 5 }, 12)).toEqual({ year: 2027, month: 5 });
	});
	it('finds the last day of a month including leap years', () => {
		expect(lastOfMonth({ year: 2028, month: 2 })).toBe('2028-02-29');
		expect(lastOfMonth({ year: 2026, month: 2 })).toBe('2026-02-28');
		expect(lastOfMonth({ year: 2026, month: 12 })).toBe('2026-12-31');
	});
});

describe('month grid', () => {
	it('uses whole Sunday-to-Saturday weeks', () => {
		expect(dayOfWeek('2026-12-10')).toBe(4); // Thursday
		const weeks = monthGrid({ year: 2026, month: 12 });
		expect(weeks).toHaveLength(5);
		expect(weeks[0][0].date).toBe('2026-11-29');
		expect(weeks[0][0].inMonth).toBe(false);
		expect(weeks[4][6].date).toBe('2027-01-02');
		for (const w of weeks) expect(w).toHaveLength(7);
	});
	it('needs only four rows when February starts on a Sunday', () => {
		expect(monthGrid({ year: 2026, month: 2 })).toHaveLength(4);
	});
	it('marks which days belong to the month', () => {
		const days = monthGrid({ year: 2026, month: 12 }).flat();
		expect(days.filter((d) => d.inMonth)).toHaveLength(31);
	});
});

describe('events by day', () => {
	const ev = (id: string, startsOn: string, endsOn: string | null, startTime: string | null) => ({
		id,
		startsOn,
		endsOn,
		startTime
	});
	it('puts a multi-day event on every day it covers, clipped to the range', () => {
		const m = eventsByDay([ev('a', '2026-12-30', '2027-01-02', null)], '2026-12-31', '2027-01-01');
		expect(m.get('2026-12-31')?.length).toBe(1);
		expect(m.get('2027-01-01')?.length).toBe(1);
		expect(m.has('2026-12-30')).toBe(false);
	});
	it('orders all-day first, then by time', () => {
		const m = eventsByDay(
			[
				ev('b', '2026-12-10', null, '18:00'),
				ev('c', '2026-12-10', null, '06:00'),
				ev('a', '2026-12-10', null, null)
			],
			'2026-12-10',
			'2026-12-10'
		);
		expect(m.get('2026-12-10')?.map((e) => e.id)).toEqual(['a', 'c', 'b']);
	});
	it('reports whether an event covers a date', () => {
		expect(coversDate(ev('a', '2026-12-10', '2026-12-12', null), '2026-12-12')).toBe(true);
		expect(coversDate(ev('a', '2026-12-10', null, null), '2026-12-11')).toBe(false);
	});
});

describe('chips and RSVP rules', () => {
	it('shows three chips and counts the rest', () => {
		expect(splitChips([1, 2, 3])).toEqual({ shown: [1, 2, 3], more: 0 });
		expect(splitChips([1, 2, 3, 4, 5])).toEqual({ shown: [1, 2, 3], more: 2 });
	});
	it('closes RSVP when the event finishes, and never opens it when RSVP is off', () => {
		const e = { startsOn: '2026-12-10', endsOn: '2026-12-12', endTime: null, rsvpEnabled: true };
		expect(rsvpOpen(e, { date: '2026-12-12', time: '23:59' })).toBe(true);
		expect(rsvpOpen(e, { date: '2026-12-13', time: '00:00' })).toBe(false);
		expect(rsvpOpen({ ...e, rsvpEnabled: false }, { date: '2026-12-10', time: '08:00' })).toBe(
			false
		);
		const timed = { startsOn: '2026-12-10', endsOn: null, endTime: '07:30', rsvpEnabled: true };
		expect(rsvpOpen(timed, { date: '2026-12-10', time: '07:29' })).toBe(true);
		expect(rsvpOpen(timed, { date: '2026-12-10', time: '07:30' })).toBe(false);
		expect(rsvpOpen(timed, { date: '2026-12-10', time: '15:00' })).toBe(false);
	});
	it('accepts only the three RSVP answers and three view names', () => {
		expect(['going', 'maybe', 'not_going'].every(isRsvpChoice)).toBe(true);
		expect(isRsvpChoice('yes')).toBe(false);
		expect(parseView('agenda')).toBe('agenda');
		expect(parseView('x')).toBe('auto');
	});
});
