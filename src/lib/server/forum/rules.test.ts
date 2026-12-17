import { describe, expect, it } from 'vitest';
import {
	cleanSearch,
	pageNumber,
	validateCategory,
	viewSummary,
	type CategoryInput
} from './rules';

const A = '3f2b8c1e-5a47-4d0b-9c6e-1a2b3c4d5e6f';
const B = '4a3c9d2f-6b58-4e1c-8d7f-2b3c4d5e6f70';
const base: CategoryInput = {
	name: 'General Discussion',
	description: 'Anything club related',
	sortOrder: '10',
	viewAll: true,
	viewClassificationIds: [],
	viewRoleIds: [],
	startRoleIds: [],
	moderateRoleIds: []
};

describe('validateCategory', () => {
	it('accepts a valid category and nulls an empty description', () => {
		const v = validateCategory({ ...base, description: '  ' });
		expect(v.ok).toBe(true);
		if (v.ok)
			expect([v.value.name, v.value.description, v.value.sortOrder]).toEqual([
				'General Discussion',
				null,
				10
			]);
	});
	it('requires a name of at most 60 characters', () => {
		expect(validateCategory({ ...base, name: ' ' }).ok).toBe(false);
		expect(validateCategory({ ...base, name: 'a'.repeat(61) }).ok).toBe(false);
		expect(validateCategory({ ...base, name: 'a'.repeat(60) }).ok).toBe(true);
	});
	it('limits the description to 200 characters', () => {
		expect(validateCategory({ ...base, description: 'x'.repeat(201) }).ok).toBe(false);
		expect(validateCategory({ ...base, description: 'x'.repeat(200) }).ok).toBe(true);
	});
	it('limits the order to 0 to 999', () => {
		expect(validateCategory({ ...base, sortOrder: '-1' }).ok).toBe(false);
		expect(validateCategory({ ...base, sortOrder: '1000' }).ok).toBe(false);
		expect(validateCategory({ ...base, sortOrder: '1.5' }).ok).toBe(false);
		expect(validateCategory({ ...base, sortOrder: '' }).ok).toBe(true);
	});
	it('refuses ids that are not ids, and keeps each id once', () => {
		expect(validateCategory({ ...base, viewAll: false, viewRoleIds: ['nope'] }).ok).toBe(false);
		const v = validateCategory({ ...base, viewAll: false, viewRoleIds: [A, A, B] });
		expect(v.ok && v.value.viewRoleIds).toEqual([A, B]);
	});
	it('refuses the everyone switch together with a viewing list', () => {
		expect(validateCategory({ ...base, viewAll: true, viewClassificationIds: [A] }).ok).toBe(false);
		expect(validateCategory({ ...base, viewAll: false, viewClassificationIds: [A] }).ok).toBe(true);
	});
	it('allows a category nobody can view', () => {
		expect(validateCategory({ ...base, viewAll: false }).ok).toBe(true);
	});
});

describe('viewSummary', () => {
	it('describes each case', () => {
		expect(viewSummary({ viewAll: true, classificationNames: [], roleNames: [] })).toBe(
			'Everyone who can open the forum'
		);
		expect(
			viewSummary({
				viewAll: false,
				classificationNames: ['Board Member'],
				roleNames: ['Treasurer']
			})
		).toBe('Board Member members, Treasurer role');
		expect(viewSummary({ viewAll: false, classificationNames: [], roleNames: [] })).toMatch(
			/^Nobody/
		);
	});
});

import {
	BODY_MAX,
	ownPostRights,
	threadPage,
	TITLE_MAX,
	validateBody,
	validateNewTopic,
	validateTitle
} from './rules';

describe('validateTitle and validateBody', () => {
	it('requires a title of at most 150 characters', () => {
		expect(validateTitle('  ').ok).toBe(false);
		expect(validateTitle('a'.repeat(TITLE_MAX + 1)).ok).toBe(false);
		const v = validateTitle('  Long   run  Sunday ');
		expect(v.ok && v.value).toBe('Long run Sunday');
	});
	it('requires text of at most 5,000 characters', () => {
		expect(validateBody('   ').ok).toBe(false);
		expect(validateBody('a'.repeat(BODY_MAX + 1)).ok).toBe(false);
		expect(validateBody('a'.repeat(BODY_MAX)).ok).toBe(true);
	});
	it('keeps line breaks, turns Windows line breaks into \\n, and trims the ends', () => {
		const v = validateBody('  one\r\ntwo\n\nthree  ');
		expect(v.ok && v.value).toBe('one\ntwo\n\nthree');
	});
	it('refuses other control characters but keeps web addresses as plain text', () => {
		expect(validateBody('bad\u0000text').ok).toBe(false);
		expect(validateBody('bad\u001btext').ok).toBe(false);
		const v = validateBody('see https://example.org/run?a=1&b=2 <b>x</b>');
		expect(v.ok && v.value).toBe('see https://example.org/run?a=1&b=2 <b>x</b>');
	});
	it('a new discussion needs both title and text', () => {
		expect(validateNewTopic({ title: '', body: 'x' }).ok).toBe(false);
		expect(validateNewTopic({ title: 'x', body: '' }).ok).toBe(false);
		expect(validateNewTopic({ title: 'x', body: 'y' }).ok).toBe(true);
	});
});

describe('ownPostRights (P8-02)', () => {
	const reply = { memberId: 'me', isOpening: false, removed: false };
	const opening = { memberId: 'me', isOpening: true, removed: false };
	it('the author can always edit', () => {
		expect(ownPostRights('me', reply, true).canEdit).toBe(true);
		expect(ownPostRights('me', opening, true).canEdit).toBe(true);
	});
	it('the author can delete a reply any time', () => {
		expect(ownPostRights('me', reply, true).canDelete).toBe(true);
	});
	it('the author can delete the discussion only while nobody has replied', () => {
		expect(ownPostRights('me', opening, false).canDelete).toBe(true);
		expect(ownPostRights('me', opening, true).canDelete).toBe(false);
	});
	it('nobody else, and nothing on a removed post', () => {
		expect(ownPostRights('you', reply, false)).toEqual({ canEdit: false, canDelete: false });
		expect(ownPostRights('me', { ...reply, removed: true }, false)).toEqual({
			canEdit: false,
			canDelete: false
		});
	});
});

describe('threadPage', () => {
	it('puts 20 posts on a page', () => {
		expect([threadPage(1), threadPage(20), threadPage(21), threadPage(40), threadPage(41)]).toEqual(
			[1, 1, 2, 2, 3]
		);
	});
});

describe('cleanSearch and pageNumber', () => {
	it('tidies spaces and control characters, keeps quotes and minus signs', () => {
		expect(cleanSearch('  "long run"   -relay \u0000 ')).toBe('"long run" -relay');
	});
	it('returns null for nothing and caps the length', () => {
		expect(cleanSearch('   ')).toBeNull();
		expect(cleanSearch('a'.repeat(300))?.length).toBe(100);
	});
	it('reads page numbers safely', () => {
		expect([
			pageNumber(null),
			pageNumber('3'),
			pageNumber('0'),
			pageNumber('-2'),
			pageNumber('x'),
			pageNumber('2.5')
		]).toEqual([1, 3, 1, 1, 1, 1]);
	});
});
