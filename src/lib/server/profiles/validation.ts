// Pure input rules for profile data and the join date. Tested in validation.test.ts.
// Every value is checked again on the server; the browser checks are a convenience only (REQ-SEC-006).
import type { SocialLink } from '../db/identity-schema.js';

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };
const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const bad = <T>(error: string): Result<T> => ({ ok: false, error });

/** Removes control characters and trims. Empty becomes null ("not set"). */
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f]/g;
export function cleanText(raw: string): string | null {
	const s = raw.replace(CONTROL, ' ').replace(/\s+/g, ' ').trim();
	return s === '' ? null : s;
}

export function validatePhone(raw: string): Result<string | null> {
	const s = cleanText(raw);
	if (s === null) return ok(null);
	if (!/^[0-9 +().-]+$/.test(s))
		return bad('Use only digits, spaces and + ( ) - . in the phone number.');
	if (s.length < 7 || s.length > 20) return bad('The phone number must be 7 to 20 characters.');
	return ok(s);
}

export type AddressInput = {
	line1: string;
	line2: string;
	city: string;
	region: string;
	postalCode: string;
};
export type Address = {
	line1: string | null;
	line2: string | null;
	city: string | null;
	region: string | null;
	postalCode: string | null;
};

const LIMITS = { line1: 100, line2: 100, city: 60, region: 60, postalCode: 20 } as const;
const LABELS = {
	line1: 'Street address',
	line2: 'Second address line',
	city: 'City',
	region: 'State or region',
	postalCode: 'Postal code'
} as const;

export function validateAddress(input: AddressInput): Result<Address> {
	const out: Address = { line1: null, line2: null, city: null, region: null, postalCode: null };
	for (const k of Object.keys(LIMITS) as (keyof AddressInput)[]) {
		const v = cleanText(input[k]);
		if (v !== null && v.length > LIMITS[k])
			return bad(`${LABELS[k]} must be ${LIMITS[k]} characters or fewer.`);
		out[k] = v;
	}
	return ok(out);
}

/** True when there is enough of an address to post a letter to (used for the mail opt-in). */
export function hasMailingAddress(a: Pick<Address, 'line1' | 'city'>): boolean {
	return !!a.line1 && !!a.city;
}

export const MAX_SOCIAL_LINKS = 5;

export function validateSocialLinks(rows: { label: string; url: string }[]): Result<SocialLink[]> {
	const out: SocialLink[] = [];
	const seen = new Set<string>();
	for (const row of rows) {
		const url = cleanText(row.url);
		const labelRaw = cleanText(row.label);
		if (url === null) {
			if (labelRaw !== null)
				return bad('A link needs a web address. Fill it in or clear the label.');
			continue;
		}
		if (url.length > 200) return bad('A web address must be 200 characters or fewer.');
		let parsed: URL;
		try {
			parsed = new URL(url);
		} catch {
			return bad(`“${url.slice(0, 40)}” is not a valid web address.`);
		}
		if (parsed.protocol !== 'https:') return bad('Links must start with https://');
		if (!parsed.hostname.includes('.'))
			return bad(`“${url.slice(0, 40)}” is not a valid web address.`);
		const sameAs = parsed.toString().replace(/\/$/, '');
		if (seen.has(sameAs))
			return bad('You entered the same web address twice. Each link must be different.');
		seen.add(sameAs);
		const label = labelRaw ?? parsed.hostname.replace(/^www\./, '');
		if (label.length > 30) return bad('A link label must be 30 characters or fewer.');
		out.push({ label, url: parsed.toString() });
	}
	if (out.length > MAX_SOCIAL_LINKS) return bad(`You can add at most ${MAX_SOCIAL_LINKS} links.`);
	return ok(out);
}

// ---------- join date ----------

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

/** Accepts YYYY-MM-DD. Not in the future, not before 1900. `today` is injectable for tests. */
export function validateJoinDate(raw: string, today: Date = new Date()): Result<string> {
	const s = raw.trim();
	const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
	if (!m) return bad('Enter the date the member joined the club.');
	const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
	const dt = new Date(Date.UTC(y, mo - 1, d));
	if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d)
		return bad('That is not a real date.');
	if (y < 1900) return bad('The join date cannot be before 1900.');
	const todayUtc = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
	// One day of slack so a member added late on the evening of the join date is not refused in another time zone.
	if (dt.getTime() > todayUtc + 24 * 3600 * 1000)
		return bad('The join date cannot be in the future.');
	return ok(s);
}

/** "2019-03-15" -> "March 2019". Null or malformed -> null (nothing is shown). */
export function formatJoinMonth(date: string | null): string | null {
	if (!date) return null;
	const m = /^(\d{4})-(\d{2})-\d{2}$/.exec(date);
	if (!m) return null;
	const month = MONTHS[Number(m[2]) - 1];
	return month ? `${month} ${m[1]}` : null;
}

export function isUuid(s: string): boolean {
	return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
}
