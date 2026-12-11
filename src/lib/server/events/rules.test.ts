import { describe, expect, it } from 'vitest';
import {
	canSeeEventType,
	cleanHttpsUrl,
	DESCRIPTION_MAX,
	PALETTE,
	TITLE_MAX,
	validateEvent,
	validateEventType,
	type EventInput
} from './rules';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const base: EventInput = {
	title: 'Saturday long run',
	eventTypeId: A,
	startsOn: '2027-03-13',
	startTime: '06:00',
	endsOn: '',
	endTime: '',
	location: '',
	organizer: '',
	description: '',
	extraInfo: '',
	websiteUrl: '',
	rsvpEnabled: false
};

describe('validateEvent', () => {
	it('accepts a minimal event and turns empty optional fields into null', () => {
		const r = validateEvent(base);
		expect(r.ok).toBe(true);
		if (r.ok) {
			expect(r.value.endsOn).toBe(null);
			expect(r.value.location).toBe(null);
			expect(r.value.websiteUrl).toBe(null);
		}
	});
	it('requires a title, a type and a date', () => {
		expect(validateEvent({ ...base, title: '  ' }).ok).toBe(false);
		expect(validateEvent({ ...base, eventTypeId: 'x' }).ok).toBe(false);
		expect(validateEvent({ ...base, startsOn: '' }).ok).toBe(false);
		expect(validateEvent({ ...base, startsOn: '2027-02-30' }).ok).toBe(false);
	});
	it('enforces length limits', () => {
		expect(validateEvent({ ...base, title: 'x'.repeat(TITLE_MAX + 1) }).ok).toBe(false);
		expect(validateEvent({ ...base, description: 'x'.repeat(DESCRIPTION_MAX + 1) }).ok).toBe(false);
	});
	it('allows an all-day event but not an end time without a start time', () => {
		expect(validateEvent({ ...base, startTime: '' }).ok).toBe(true);
		expect(validateEvent({ ...base, startTime: '', endTime: '09:00' }).ok).toBe(false);
	});
	it('checks end date and end time order', () => {
		expect(validateEvent({ ...base, endsOn: '2027-03-12' }).ok).toBe(false);
		expect(validateEvent({ ...base, endsOn: '2027-03-15' }).ok).toBe(true);
		expect(validateEvent({ ...base, endTime: '05:00' }).ok).toBe(false);
		expect(validateEvent({ ...base, endTime: '08:00' }).ok).toBe(true);
	});
	it('allows an earlier end time on a later day, and treats an end date equal to the start as none', () => {
		expect(validateEvent({ ...base, endsOn: '2027-03-14', endTime: '05:00' }).ok).toBe(true);
		const r = validateEvent({ ...base, endsOn: '2027-03-13' });
		expect(r.ok && r.value.endsOn).toBe(null);
	});
	it('accepts only https websites', () => {
		expect(validateEvent({ ...base, websiteUrl: 'https://example.org/race' }).ok).toBe(true);
		expect(validateEvent({ ...base, websiteUrl: 'http://example.org' }).ok).toBe(false);
		expect(validateEvent({ ...base, websiteUrl: 'javascript:alert(1)' }).ok).toBe(false);
		expect(validateEvent({ ...base, websiteUrl: 'https://user:pw@example.org' }).ok).toBe(false);
		expect(cleanHttpsUrl('https://localhost/x')).toBe(null);
	});
	it('refuses control characters but keeps line breaks in descriptions', () => {
		expect(validateEvent({ ...base, title: 'a\u0000b' }).ok).toBe(false);
		expect(validateEvent({ ...base, description: 'line1\nline2' }).ok).toBe(true);
		expect(validateEvent({ ...base, description: 'a\u0007b' }).ok).toBe(false);
	});
});

describe('validateEventType', () => {
	const t = {
		name: 'Group Run',
		shortLabel: 'run',
		color: 'teal',
		sortOrder: '',
		restricted: false,
		classificationIds: [] as string[]
	};
	it('uppercases the label and defaults the order', () => {
		const r = validateEventType(t);
		expect(r.ok && r.value.shortLabel).toBe('RUN');
		expect(r.ok && r.value.sortOrder).toBe(0);
	});
	it('checks name, label, colour and order', () => {
		expect(validateEventType({ ...t, name: ' ' }).ok).toBe(false);
		expect(validateEventType({ ...t, shortLabel: 'R' }).ok).toBe(false);
		expect(validateEventType({ ...t, shortLabel: 'ABCDE' }).ok).toBe(false);
		expect(validateEventType({ ...t, shortLabel: 'A-B' }).ok).toBe(false);
		expect(validateEventType({ ...t, color: 'pink' }).ok).toBe(false);
		expect(validateEventType({ ...t, sortOrder: '1.5' }).ok).toBe(false);
		expect(validateEventType({ ...t, sortOrder: '1000' }).ok).toBe(false);
	});
	it('refuses a restriction with no classification and ignores classifications when not restricted', () => {
		expect(validateEventType({ ...t, restricted: true }).ok).toBe(false);
		expect(validateEventType({ ...t, restricted: true, classificationIds: ['nope'] }).ok).toBe(
			false
		);
		const ok = validateEventType({ ...t, restricted: true, classificationIds: [A, A, B] });
		expect(ok.ok && ok.value.classificationIds).toEqual([A, B]);
		const open = validateEventType({ ...t, restricted: false, classificationIds: [A] });
		expect(open.ok && open.value.classificationIds).toEqual([]);
	});
});

describe('canSeeEventType', () => {
	it('lets everyone see an unrestricted type', () => {
		expect(canSeeEventType({ classificationId: A, canManage: false }, [])).toBe(true);
		expect(canSeeEventType({ classificationId: null, canManage: false }, [])).toBe(true);
	});
	it('limits a restricted type to the listed classifications', () => {
		expect(canSeeEventType({ classificationId: A, canManage: false }, [A, B])).toBe(true);
		expect(canSeeEventType({ classificationId: B, canManage: false }, [A])).toBe(false);
		expect(canSeeEventType({ classificationId: null, canManage: false }, [A])).toBe(false);
	});
	it('lets Event Managers see every type', () => {
		expect(canSeeEventType({ classificationId: B, canManage: true }, [A])).toBe(true);
	});
});

describe('palette', () => {
	const lum = (hex: string) => {
		const [r, g, b] = [1, 3, 5]
			.map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
			.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
		return 0.2126 * r + 0.7152 * g + 0.0722 * b;
	};
	const ratio = (a: string, b: string) => {
		const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
		return (hi + 0.05) / (lo + 0.05);
	};
	it('has eight colours and every pair meets 4.5:1 contrast', () => {
		expect(PALETTE).toHaveLength(8);
		for (const p of PALETTE) expect(ratio(p.bg, p.fg) >= 4.5).toBe(true);
	});
});
