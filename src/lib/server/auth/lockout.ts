// Sign-in lockout (P-04): 5 failures in 15 minutes locks the account for 15 minutes. Counters are in the
// database, because serverless instances do not share memory. The window arithmetic is pure and tested.
import { and, count, eq, gt, lt, sql } from 'drizzle-orm';
import type { NeonDatabase } from 'drizzle-orm/neon-serverless';
import { securityEvent } from '../db/identity-schema.js';
import {
	ACCOUNT_FAILURE_LIMIT,
	IP_FAILURE_LIMIT,
	LOCK_WINDOW_MS,
	RESET_PER_EMAIL_LIMIT,
	RESET_PER_IP_LIMIT,
	RESET_WINDOW_MS,
	isOverLimit,
	normaliseEmail,
	type EventKind
} from './lockout-rules.js';

export { normaliseEmail };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = NeonDatabase<any>;

export async function recordEvent(db: Db, kind: EventKind, key: string): Promise<number> {
	await db.insert(securityEvent).values({ kind, key });
	// Keep the table small: drop anything older than a day, whichever key it belongs to.
	await db.delete(securityEvent).where(lt(securityEvent.at, sql`now() - interval '1 day'`));
	return recentCount(db, kind, key, kind.startsWith('reset') ? RESET_WINDOW_MS : LOCK_WINDOW_MS);
}

export async function recentCount(
	db: Db,
	kind: EventKind,
	key: string,
	windowMs: number
): Promise<number> {
	const since = new Date(Date.now() - windowMs);
	const [row] = await db
		.select({ n: count() })
		.from(securityEvent)
		.where(
			and(eq(securityEvent.kind, kind), eq(securityEvent.key, key), gt(securityEvent.at, since))
		);
	return row?.n ?? 0;
}

export async function clearEvents(db: Db, kind: EventKind, key: string): Promise<void> {
	await db
		.delete(securityEvent)
		.where(and(eq(securityEvent.kind, kind), eq(securityEvent.key, key)));
}

/** True when this email or this address has used up its failures. */
export async function isSignInLocked(db: Db, email: string, ip: string | null): Promise<boolean> {
	const a = await recentCount(db, 'login_account', normaliseEmail(email), LOCK_WINDOW_MS);
	if (isOverLimit(a, ACCOUNT_FAILURE_LIMIT)) return true;
	if (ip) {
		const i = await recentCount(db, 'login_ip', ip, LOCK_WINDOW_MS);
		if (isOverLimit(i, IP_FAILURE_LIMIT)) return true;
	}
	return false;
}

/** Records one failure. Returns true exactly when this failure is the one that locks the account. */
export async function recordSignInFailure(
	db: Db,
	email: string,
	ip: string | null
): Promise<{ justLocked: boolean }> {
	const n = await recordEvent(db, 'login_account', normaliseEmail(email));
	if (ip) await recordEvent(db, 'login_ip', ip);
	return { justLocked: n === ACCOUNT_FAILURE_LIMIT };
}

export async function clearSignInFailures(db: Db, email: string): Promise<void> {
	await clearEvents(db, 'login_account', normaliseEmail(email));
}

/** Reset-request limiter: true when this request must be silently ignored. */
export async function resetRequestBlocked(
	db: Db,
	email: string,
	ip: string | null
): Promise<boolean> {
	const e = await recordEvent(db, 'reset_email', normaliseEmail(email));
	const i = ip ? await recordEvent(db, 'reset_ip', ip) : 0;
	return e > RESET_PER_EMAIL_LIMIT || i > RESET_PER_IP_LIMIT;
}
