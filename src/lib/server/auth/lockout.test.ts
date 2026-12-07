import { describe, expect, it } from 'vitest';
import {
	ACCOUNT_FAILURE_LIMIT,
	LOCK_WINDOW_MS,
	countInWindow,
	isOverLimit,
	normaliseEmail
} from './lockout-rules';

const now = new Date('2026-12-04T12:00:00Z');
const minutesAgo = (m: number) => new Date(now.getTime() - m * 60_000);

describe('lockout window', () => {
	it('counts only failures inside the 15 minute window', () => {
		const times = [minutesAgo(1), minutesAgo(5), minutesAgo(14), minutesAgo(16), minutesAgo(60)];
		expect(countInWindow(times, now, LOCK_WINDOW_MS)).toBe(3);
	});
	it('locks on the fifth failure, not the fourth', () => {
		expect(isOverLimit(4, ACCOUNT_FAILURE_LIMIT)).toBe(false);
		expect(isOverLimit(5, ACCOUNT_FAILURE_LIMIT)).toBe(true);
	});
	it('unlocks once old failures age out', () => {
		const five = [1, 2, 3, 4, 14].map(minutesAgo);
		expect(isOverLimit(countInWindow(five, now, LOCK_WINDOW_MS), ACCOUNT_FAILURE_LIMIT)).toBe(true);
		const later = new Date(now.getTime() + 2 * 60_000); // two minutes later the oldest has aged out
		expect(isOverLimit(countInWindow(five, later, LOCK_WINDOW_MS), ACCOUNT_FAILURE_LIMIT)).toBe(
			false
		);
	});
	it('treats email case and spaces the same', () => {
		expect(normaliseEmail('  Ann@Example.ORG ')).toBe('ann@example.org');
	});
});
