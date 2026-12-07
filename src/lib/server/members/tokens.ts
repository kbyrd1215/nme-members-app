import { createHash, randomBytes } from 'node:crypto';

export const INVITATION_LIFETIME_MS = 72 * 60 * 60 * 1000; // 72 hours, decision D-03

/** 32 random bytes, URL-safe. Only hashToken(token) is ever stored. */
export function newToken(): string {
	return randomBytes(32).toString('base64url');
}

export function hashToken(token: string): string {
	return createHash('sha256').update(token).digest('hex');
}

export function isUsable(
	row: { usedAt: Date | null; expiresAt: Date },
	now: Date = new Date()
): boolean {
	return row.usedAt === null && row.expiresAt.getTime() > now.getTime();
}
