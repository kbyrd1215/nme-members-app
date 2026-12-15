import { describe, expect, it } from 'vitest';
import { PALETTE } from '../../events/palette';
import { isUuid, validateRaceType } from './rules';
import { STARTER_RACE_TYPES } from './starter-types';

const ok = { name: 'Gravel', shortLabel: 'grv', color: 'teal', sortOrder: '' };

describe('validateRaceType', () => {
	it('accepts a valid type, upper-cases the label and defaults the order to 0', () => {
		const v = validateRaceType(ok);
		expect(v.ok).toBe(true);
		if (v.ok)
			expect(v.value).toEqual({ name: 'Gravel', shortLabel: 'GRV', color: 'teal', sortOrder: 0 });
	});
	it('tidies spaces in the name', () => {
		const v = validateRaceType({ ...ok, name: '  Fun   Run ' });
		expect(v.ok && v.value.name).toBe('Fun Run');
	});
	it('refuses an empty name, one over 40 characters and one with control characters', () => {
		expect(validateRaceType({ ...ok, name: '   ' }).ok).toBe(false);
		expect(validateRaceType({ ...ok, name: 'x'.repeat(41) }).ok).toBe(false);
		expect(validateRaceType({ ...ok, name: 'x'.repeat(40) }).ok).toBe(true);
		expect(validateRaceType({ ...ok, name: `a${String.fromCharCode(7)}b` }).ok).toBe(false);
	});
	it('needs a short label of 2 to 4 letters or digits', () => {
		for (const bad of ['', 'A', 'ABCDE', 'A-B', 'A B', 'ÄB'])
			expect(validateRaceType({ ...ok, shortLabel: bad }).ok, bad).toBe(false);
		for (const good of ['AB', 'a1', 'ABCD', '5K'])
			expect(validateRaceType({ ...ok, shortLabel: good }).ok, good).toBe(true);
	});
	it('accepts only palette colours', () => {
		expect(validateRaceType({ ...ok, color: 'pink' }).ok).toBe(false);
		for (const p of PALETTE) expect(validateRaceType({ ...ok, color: p.key }).ok).toBe(true);
	});
	it('keeps the order to whole numbers from 0 to 999', () => {
		expect(validateRaceType({ ...ok, sortOrder: '999' }).ok).toBe(true);
		for (const bad of ['-1', '1000', '1.5', 'abc'])
			expect(validateRaceType({ ...ok, sortOrder: bad }).ok, bad).toBe(false);
	});
});

describe('isUuid', () => {
	it('recognises ids', () => {
		expect(isUuid('3f0c2a54-5c52-4a53-9d6c-0b0a5f6f3c11')).toBe(true);
		expect(isUuid('nope')).toBe(false);
	});
});

describe('starter race types', () => {
	it('are the six agreed types with unique keys, names, labels, orders', () => {
		expect(STARTER_RACE_TYPES.map((t) => t.name)).toEqual([
			'Road',
			'Trail',
			'Triathlon',
			'Track',
			'Bike',
			'Other'
		]);
		for (const field of ['key', 'name', 'shortLabel', 'sortOrder'] as const) {
			const values = STARTER_RACE_TYPES.map((t) => t[field]);
			expect(new Set(values).size).toBe(values.length);
		}
	});
	it('use valid labels and palette colours, and give blue, orange and purple to the first three', () => {
		for (const t of STARTER_RACE_TYPES)
			expect(
				validateRaceType({
					name: t.name,
					shortLabel: t.shortLabel,
					color: t.color,
					sortOrder: String(t.sortOrder)
				}).ok,
				t.name
			).toBe(true);
		expect(STARTER_RACE_TYPES.slice(0, 3).map((t) => t.color)).toEqual([
			'blue',
			'orange',
			'purple'
		]);
	});
});

import {
	canDeleteRace,
	canEditRace,
	parseFinish,
	similarRaces,
	similarity,
	validateEntry,
	validateRace
} from './rules';

const raceIn = {
	name: 'Oxford Half Marathon',
	raceTypeId: '3f2b8c1e-5a47-4d0b-9c6e-1a2b3c4d5e6f',
	startsOn: '2027-03-06',
	endsOn: '',
	location: 'Oxford, MS',
	websiteUrl: ''
};

describe('validateRace', () => {
	it('accepts a valid race and nulls empty optional fields', () => {
		const v = validateRace(raceIn);
		expect(v.ok).toBe(true);
		if (v.ok)
			expect([v.value.name, v.value.endsOn, v.value.websiteUrl, v.value.location]).toEqual([
				'Oxford Half Marathon',
				null,
				null,
				'Oxford, MS'
			]);
	});
	it('requires a name, a type and a valid date', () => {
		expect(validateRace({ ...raceIn, name: ' ' }).ok).toBe(false);
		expect(validateRace({ ...raceIn, raceTypeId: '' }).ok).toBe(false);
		expect(validateRace({ ...raceIn, startsOn: '2027-02-30' }).ok).toBe(false);
	});
	it('refuses a last day before the first, and treats the same day as a single day', () => {
		expect(validateRace({ ...raceIn, endsOn: '2027-03-05' }).ok).toBe(false);
		const same = validateRace({ ...raceIn, endsOn: '2027-03-06' });
		expect(same.ok && same.value.endsOn).toBe(null);
	});
	it('accepts only https websites', () => {
		expect(validateRace({ ...raceIn, websiteUrl: 'http://x.org' }).ok).toBe(false);
		expect(validateRace({ ...raceIn, websiteUrl: 'javascript:alert(1)' }).ok).toBe(false);
		expect(validateRace({ ...raceIn, websiteUrl: 'https://x.org/race' }).ok).toBe(true);
	});
	it('limits the name to 120 characters', () => {
		expect(validateRace({ ...raceIn, name: 'a'.repeat(121) }).ok).toBe(false);
		expect(validateRace({ ...raceIn, name: 'a'.repeat(120) }).ok).toBe(true);
	});
});

describe('parseFinish', () => {
	it('is empty when nothing is typed', () => {
		const v = parseFinish('', '', '');
		expect(v.ok && v.value).toBe(null);
	});
	it('converts to seconds', () => {
		const v = parseFinish('1', '02', '03');
		expect(v.ok && v.value).toBe(3723);
		const w = parseFinish('', '25', '');
		expect(w.ok && w.value).toBe(1500);
	});
	it('refuses 0:00:00, 100 hours, 60 minutes, letters and negatives', () => {
		expect(parseFinish('0', '0', '0').ok).toBe(false);
		expect(parseFinish('100', '0', '1').ok).toBe(false);
		expect(parseFinish('1', '60', '0').ok).toBe(false);
		expect(parseFinish('1', '0', '60').ok).toBe(false);
		expect(parseFinish('a', '1', '1').ok).toBe(false);
		expect(parseFinish('-1', '1', '1').ok).toBe(false);
		expect(parseFinish('1.5', '1', '1').ok).toBe(false);
	});
});

describe('validateEntry', () => {
	const e = {
		distance: ' Half  marathon ',
		h: '1',
		m: '45',
		s: '0',
		result: '3rd',
		comments: 'Windy'
	};
	it('keeps finish time and result once the race has started', () => {
		const v = validateEntry(e, true);
		expect(v.ok && v.value).toEqual({
			distance: 'Half marathon',
			finishSeconds: 6300,
			result: '3rd',
			comments: 'Windy'
		});
	});
	it('refuses a finish time or result before the race has started, but accepts distance and comments', () => {
		expect(validateEntry(e, false).ok).toBe(false);
		const v = validateEntry({ ...e, h: '', m: '', s: '', result: '' }, false);
		expect(v.ok && v.value).toEqual({
			distance: 'Half marathon',
			finishSeconds: null,
			result: null,
			comments: 'Windy'
		});
	});
	it('enforces length limits', () => {
		expect(validateEntry({ ...e, distance: 'x'.repeat(41) }, true).ok).toBe(false);
		expect(validateEntry({ ...e, result: 'x'.repeat(101) }, true).ok).toBe(false);
		expect(validateEntry({ ...e, comments: 'x'.repeat(501) }, true).ok).toBe(false);
	});
});

describe('similar races', () => {
	const a = { name: 'Oxford Half Marathon', startsOn: '2027-03-06', endsOn: null };
	it('same year and same squashed name is the strongest match', () => {
		expect(
			similarity(a, { name: 'oxford  half-marathon', startsOn: '2027-03-06', endsOn: null })
		).toBe(2);
	});
	it('a different race on other dates is no match', () => {
		expect(similarity(a, { name: 'Tupelo 10K', startsOn: '2027-09-01', endsOn: null })).toBe(0);
	});
	it('lists the best matches first and limits the list', () => {
		const list = [
			{ name: 'Tupelo 10K', startsOn: '2027-03-06', endsOn: null },
			{ name: 'Oxford Half Marathon', startsOn: '2027-03-07', endsOn: null }
		];
		expect(similarRaces(a, list)[0]?.name).toBe('Oxford Half Marathon');
		expect(similarRaces(a, list, 1)).toHaveLength(1);
	});
});

describe('race rights', () => {
	const r = { createdBy: 'me' };
	it('the creator or a manager can edit; others cannot', () => {
		expect(canEditRace({ memberId: 'me', canManage: false }, r)).toBe(true);
		expect(canEditRace({ memberId: 'x', canManage: true }, r)).toBe(true);
		expect(canEditRace({ memberId: 'x', canManage: false }, r)).toBe(false);
	});
	it('the creator deletes only a race nobody else entered and with no photos', () => {
		const me = { memberId: 'me', canManage: false };
		expect(canDeleteRace(me, r, { otherEntries: 0, photos: 0 })).toBe(true);
		expect(canDeleteRace(me, r, { otherEntries: 1, photos: 0 })).toBe(false);
		expect(canDeleteRace(me, r, { otherEntries: 0, photos: 2 })).toBe(false);
		expect(
			canDeleteRace({ memberId: 'x', canManage: true }, r, { otherEntries: 5, photos: 3 })
		).toBe(true);
		expect(
			canDeleteRace({ memberId: 'x', canManage: false }, r, { otherEntries: 0, photos: 0 })
		).toBe(false);
	});
});
