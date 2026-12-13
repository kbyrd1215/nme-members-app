import { describe, expect, it } from 'vitest';
import {
	addDays,
	clubToday,
	compareDates,
	daysBetween,
	eventStatus,
	clubNow,
	isFinished,
	formatDateLong,
	formatDateRange,
	formatTimeRange,
	isValidDate,
	normalizeTime
} from './dates';

describe('isValidDate and normalizeTime', () => {
	it('accepts real dates and rejects impossible ones', () => {
		expect(isValidDate('2028-02-29')).toBe(true);
		expect(isValidDate('2027-02-29')).toBe(false);
		expect(isValidDate('2027-13-01')).toBe(false);
		expect(isValidDate('2027-4-1')).toBe(false);
		expect(isValidDate('1999-12-31')).toBe(false);
		expect(isValidDate('')).toBe(false);
	});
	it('normalizes times', () => {
		expect(normalizeTime('06:00')).toBe('06:00');
		expect(normalizeTime('18:45:00')).toBe('18:45');
		expect(normalizeTime('24:00')).toBe(null);
		expect(normalizeTime('6:00')).toBe(null);
	});
});

describe('date arithmetic', () => {
	it('adds days across months, years and leap days', () => {
		expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
		expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
		expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
	});
	it('counts days between dates, across the daylight-saving change', () => {
		expect(daysBetween('2027-03-13', '2027-03-15')).toBe(2);
		expect(daysBetween('2026-12-10', '2026-12-10')).toBe(0);
	});
	it('compares fixed-width dates as text', () => {
		expect(compareDates('2026-12-09', '2026-12-10')).toBe(-1);
		expect(compareDates('2026-12-10', '2026-12-10')).toBe(0);
	});
});

describe('clubToday (Central Time)', () => {
	it('changes day at midnight Central, not at midnight UTC', () => {
		expect(clubToday(new Date('2026-12-10T05:59:59Z'))).toBe('2026-12-09');
		expect(clubToday(new Date('2026-12-10T06:00:00Z'))).toBe('2026-12-10');
	});
	it('is right on both sides of the March 2027 daylight-saving change', () => {
		expect(clubToday(new Date('2027-03-14T06:30:00Z'))).toBe('2027-03-14');
		expect(clubToday(new Date('2027-03-15T04:30:00Z'))).toBe('2027-03-14');
		expect(clubToday(new Date('2027-03-15T05:30:00Z'))).toBe('2027-03-15');
	});
	it('is right in summer (UTC minus 5)', () => {
		expect(clubToday(new Date('2027-07-01T04:59:00Z'))).toBe('2027-06-30');
		expect(clubToday(new Date('2027-07-01T05:00:00Z'))).toBe('2027-07-01');
	});
});

describe('eventStatus', () => {
	const today = '2026-12-10';
	it('is upcoming, current or past from the dates alone', () => {
		expect(eventStatus({ startsOn: '2026-12-11', endsOn: null }, today)).toBe('upcoming');
		expect(eventStatus({ startsOn: '2026-12-10', endsOn: null }, today)).toBe('current');
		expect(eventStatus({ startsOn: '2026-12-09', endsOn: null }, today)).toBe('past');
	});
	it('treats a multi-day event as current until its last day is over', () => {
		expect(eventStatus({ startsOn: '2026-12-08', endsOn: '2026-12-10' }, today)).toBe('current');
		expect(eventStatus({ startsOn: '2026-12-08', endsOn: '2026-12-09' }, today)).toBe('past');
		expect(eventStatus({ startsOn: '2026-12-10', endsOn: '2026-12-12' }, today)).toBe('current');
	});
});

describe('formatting', () => {
	it('formats time ranges', () => {
		expect(formatTimeRange(null, null)).toBe('All day');
		expect(formatTimeRange('06:00', null)).toBe('6:00 AM');
		expect(formatTimeRange('06:00', '08:30')).toBe('6:00 AM – 8:30 AM');
		expect(formatTimeRange('00:15', '12:00')).toBe('12:15 AM – 12:00 PM');
		expect(formatTimeRange('13:05', '23:59')).toBe('1:05 PM – 11:59 PM');
	});
	it('formats dates', () => {
		expect(formatDateLong('2027-03-14')).toBe('Sunday, March 14, 2027');
		expect(formatDateRange({ startsOn: '2027-03-14', endsOn: null })).toBe('Mar 14, 2027');
		expect(formatDateRange({ startsOn: '2027-03-14', endsOn: '2027-03-16' })).toBe(
			'Mar 14 – Mar 16, 2027'
		);
		expect(formatDateRange({ startsOn: '2026-12-30', endsOn: '2027-01-02' })).toBe(
			'Dec 30, 2026 – Jan 2, 2027'
		);
	});
});

describe('finished events', () => {
	it('is finished after the end time on the last day, but not before', () => {
		const e = { startsOn: '2026-12-10', endsOn: null, endTime: '07:30' };
		expect(isFinished(e, { date: '2026-12-10', time: '07:29' })).toBe(false);
		expect(isFinished(e, { date: '2026-12-10', time: '07:30' })).toBe(true);
		expect(isFinished(e, { date: '2026-12-11', time: '00:00' })).toBe(true);
		expect(isFinished(e, { date: '2026-12-09', time: '23:00' })).toBe(false);
	});
	it('lasts to the end of its last day when there is no end time', () => {
		expect(
			isFinished(
				{ startsOn: '2026-12-10', endsOn: null, endTime: null },
				{ date: '2026-12-10', time: '23:59' }
			)
		).toBe(false);
		expect(
			isFinished(
				{ startsOn: '2026-12-10', endsOn: '2026-12-12', endTime: '09:00' },
				{ date: '2026-12-11', time: '20:00' }
			)
		).toBe(false);
		expect(
			isFinished(
				{ startsOn: '2026-12-10', endsOn: '2026-12-12', endTime: '09:00' },
				{ date: '2026-12-12', time: '09:01' }
			)
		).toBe(true);
	});
	it('reads Central Time, with midnight as 00', () => {
		const n = clubNow(new Date('2026-12-11T06:05:00Z')); // 00:05 CST
		expect(n).toEqual({ date: '2026-12-11', time: '00:05' });
		expect(clubNow(new Date('2026-07-01T04:30:00Z'))).toEqual({
			date: '2026-06-30',
			time: '23:30'
		}); // CDT
	});
});
