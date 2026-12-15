import { describe, expect, it } from 'vitest';
import { finishParts, formatFinish, hasStarted, isInProgress } from './rules';

describe('race dates', () => {
	it('a race has started from its first day', () => {
		expect(hasStarted('2026-12-14', '2026-12-14')).toBe(true);
		expect(hasStarted('2026-12-15', '2026-12-14')).toBe(false);
		expect(hasStarted('2026-12-01', '2026-12-14')).toBe(true);
	});
	it('is in progress only when started and the last day is later than today', () => {
		expect(isInProgress({ startsOn: '2026-12-13', endsOn: '2026-12-15' }, '2026-12-14')).toBe(true);
		expect(isInProgress({ startsOn: '2026-12-13', endsOn: '2026-12-14' }, '2026-12-14')).toBe(
			false
		);
		expect(isInProgress({ startsOn: '2026-12-13', endsOn: null }, '2026-12-14')).toBe(false);
		expect(isInProgress({ startsOn: '2026-12-15', endsOn: '2026-12-16' }, '2026-12-14')).toBe(
			false
		);
	});
});

describe('finish time display', () => {
	it('formats as h:mm:ss', () => {
		expect(formatFinish(3723)).toBe('1:02:03');
		expect(formatFinish(59)).toBe('0:00:59');
		expect(formatFinish(99 * 3600)).toBe('99:00:00');
	});
	it('splits into form parts and back to empty', () => {
		expect(finishParts(3723)).toEqual({ h: '1', m: '2', s: '3' });
		expect(finishParts(null)).toEqual({ h: '', m: '', s: '' });
	});
});
