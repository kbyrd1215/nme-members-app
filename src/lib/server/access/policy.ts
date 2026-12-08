// Pure rules for configuring classifications and roles. Tested in policy.test.ts.
import { LOCKED_ROLE_KEY, TWO_FACTOR_LOCKED_ROLE_KEYS } from '../authz/seed-data.js';

export const isLockedRole = (key: string) => key === LOCKED_ROLE_KEY;
export const isTwoFactorLocked = (key: string) => TWO_FACTOR_LOCKED_ROLE_KEYS.includes(key);

/** "Cycling Club Captain" becomes "cycling_club_captain". Used to make a stable key from a display name. */
export function slugify(name: string): string {
	const s = name
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '_')
		.replace(/^_+|_+$/g, '')
		.slice(0, 40);
	return s || 'item';
}

export function uniqueKey(base: string, existing: readonly string[]): string {
	if (!existing.includes(base)) return base;
	for (let i = 2; i < 1000; i++) if (!existing.includes(`${base}_${i}`)) return `${base}_${i}`;
	throw new Error('Could not make a unique key');
}

export function validateName(name: string): string | null {
	const n = name.trim();
	if (n.length < 2) return 'Enter a name of at least 2 characters.';
	if (n.length > 60) return 'Use 60 characters or fewer for the name.';
	return null;
}

export function validateReason(reason: string): string | null {
	const r = reason.trim();
	if (r.length < 5)
		return 'Give a reason of at least 5 characters, so the exception can be understood later.';
	if (r.length > 300) return 'Keep the reason to 300 characters or fewer.';
	return null;
}

export type Change = { added: string[]; removed: string[] };
export function diffKeys(current: readonly string[], wanted: readonly string[]): Change {
	const cur = new Set(current);
	const want = new Set(wanted);
	return {
		added: [...want].filter((k) => !cur.has(k)).sort(),
		removed: [...cur].filter((k) => !want.has(k)).sort()
	};
}
