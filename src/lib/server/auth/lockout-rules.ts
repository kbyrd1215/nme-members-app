// Pure parts of the lockout logic, kept apart from the database code so they are easy to test.

export const ACCOUNT_FAILURE_LIMIT = 5;
export const IP_FAILURE_LIMIT = 20;
export const LOCK_WINDOW_MS = 15 * 60 * 1000;
export const RESET_WINDOW_MS = 60 * 60 * 1000;
export const RESET_PER_EMAIL_LIMIT = 3;
export const RESET_PER_IP_LIMIT = 10;

export type EventKind = 'login_account' | 'login_ip' | 'reset_email' | 'reset_ip';

/** Pure: how many of these timestamps fall inside the window ending at "now"? */
export function countInWindow(times: Date[], now: Date, windowMs: number): number {
	const from = now.getTime() - windowMs;
	return times.filter((t) => t.getTime() > from && t.getTime() <= now.getTime()).length;
}

export function isOverLimit(recentCount: number, limit: number): boolean {
	return recentCount >= limit;
}

export function normaliseEmail(email: string): string {
	return email.trim().toLowerCase();
}
