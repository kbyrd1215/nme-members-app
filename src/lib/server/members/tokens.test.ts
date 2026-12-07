import { describe, expect, it } from 'vitest';
import { INVITATION_LIFETIME_MS, hashToken, isUsable, newToken } from './tokens';

describe('invitation tokens', () => {
	it('makes 32 random bytes and never repeats', () => {
		const a = newToken();
		expect(Buffer.from(a, 'base64url')).toHaveLength(32);
		expect(newToken()).not.toBe(a);
	});
	it('stores only a hash that cannot be turned back into the token (T5)', () => {
		const t = newToken();
		expect(hashToken(t)).toMatch(/^[0-9a-f]{64}$/);
		expect(hashToken(t)).not.toContain(t);
		expect(hashToken(t + 'x')).not.toBe(hashToken(t)); // a changed character fails
	});
	it('lasts 72 hours and works once (T4)', () => {
		expect(INVITATION_LIFETIME_MS).toBe(72 * 3600 * 1000);
		const now = new Date('2026-12-04T12:00:00Z');
		const fresh = { usedAt: null, expiresAt: new Date(now.getTime() + 1000) };
		expect(isUsable(fresh, now)).toBe(true);
		expect(isUsable({ ...fresh, usedAt: now }, now)).toBe(false);
		expect(isUsable({ usedAt: null, expiresAt: new Date(now.getTime() - 1) }, now)).toBe(false);
	});
});
