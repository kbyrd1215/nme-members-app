import { describe, expect, it } from 'vitest';
import {
	newDocumentKey,
	parseKindFilter,
	parseStatusFilter,
	validateDocument,
	validateUploadRequest
} from './rules';

const ID = '11111111-2222-3333-4444-555555555555';
const base = {
	kind: 'general',
	title: 'Club code of conduct',
	documentDate: '2026-03-12',
	description: '',
	restricted: false,
	classificationIds: [] as string[]
};

describe('validateDocument', () => {
	it('accepts a plain document and tidies the title', () => {
		const r = validateDocument({ ...base, title: '  Club   code ' });
		expect(r.ok && r.value.title).toBe('Club code');
		expect(r.ok && r.value.description).toBeNull();
	});
	it('refuses an unknown kind, an empty or long title, a bad date and a long description', () => {
		expect(validateDocument({ ...base, kind: 'secret' }).ok).toBe(false);
		expect(validateDocument({ ...base, title: '   ' }).ok).toBe(false);
		expect(validateDocument({ ...base, title: 'x'.repeat(121) }).ok).toBe(false);
		expect(validateDocument({ ...base, documentDate: '2026-02-30' }).ok).toBe(false);
		expect(validateDocument({ ...base, description: 'x'.repeat(501) }).ok).toBe(false);
	});
	it('limits by classification only for general documents, and needs at least one', () => {
		expect(validateDocument({ ...base, restricted: true, classificationIds: [] }).ok).toBe(false);
		expect(validateDocument({ ...base, restricted: true, classificationIds: ['nope'] }).ok).toBe(
			false
		);
		const ok = validateDocument({ ...base, restricted: true, classificationIds: [ID, ID] });
		expect(ok.ok && ok.value.classificationIds).toEqual([ID]);
		for (const kind of ['bylaws', 'minutes', 'financial'])
			expect(
				validateDocument({ ...base, kind, restricted: true, classificationIds: [ID] }).ok,
				kind
			).toBe(false);
	});
	it('drops classification ids when the document is not restricted', () => {
		const r = validateDocument({ ...base, restricted: false, classificationIds: [ID] });
		expect(r.ok && r.value.classificationIds).toEqual([]);
	});
});

describe('validateUploadRequest', () => {
	it('accepts the three types and cleans the name', () => {
		const r = validateUploadRequest({
			kind: 'minutes',
			fileName: 'C:\\x\\March "draft".pdf',
			size: 1000
		});
		expect(r.ok && r.value.fileName).toBe('March draft.pdf');
		expect(r.ok && r.value.contentType).toBe('application/pdf');
	});
	it('refuses other types, empty files and files over 25 MB', () => {
		expect(validateUploadRequest({ kind: 'minutes', fileName: 'a.exe', size: 10 }).ok).toBe(false);
		expect(validateUploadRequest({ kind: 'minutes', fileName: 'a.docm', size: 10 }).ok).toBe(false);
		expect(validateUploadRequest({ kind: 'minutes', fileName: 'a.pdf', size: 0 }).ok).toBe(false);
		expect(
			validateUploadRequest({ kind: 'minutes', fileName: 'a.pdf', size: 25 * 1024 * 1024 + 1 }).ok
		).toBe(false);
		expect(
			validateUploadRequest({ kind: 'minutes', fileName: 'a.pdf', size: 25 * 1024 * 1024 }).ok
		).toBe(true);
		expect(validateUploadRequest({ kind: 'nope', fileName: 'a.pdf', size: 10 }).ok).toBe(false);
	});
});

describe('filters and keys', () => {
	it('falls back safely', () => {
		expect(parseStatusFilter('draft')).toBe('draft');
		expect(parseStatusFilter('x')).toBe('all');
		expect(parseKindFilter('financial')).toBe('financial');
		expect(parseKindFilter('x')).toBe('');
	});
	it('makes random, unguessable object keys', () => {
		expect(newDocumentKey()).toMatch(/^documents\/[0-9a-f-]{36}$/);
		expect(newDocumentKey()).not.toBe(newDocumentKey());
	});
});
