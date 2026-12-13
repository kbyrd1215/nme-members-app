// Pure rules for club documents (Phase 6a). No database here; tested in rules.test.ts.
import { isValidDate } from '../../events/dates.js';
import {
	MAX_DOCUMENT_BYTES,
	cleanFileName,
	contentTypeForName,
	extensionOf
} from '../../documents/files.js';
import { isDocKind, type DocKind } from '../../documents/kinds.js';
import { isUuid, type Validation } from '../events/rules.js';

export const DOC_TITLE_MAX = 120;
export const DOC_DESCRIPTION_MAX = 500;
export const DOC_PAGE_SIZE = 25;
export const TICKET_LIFETIME_SECONDS = 15 * 60;
export const MAX_OPEN_TICKETS = 5;

export const newDocumentKey = (): string => `documents/${crypto.randomUUID()}`;
export const newPendingDocumentKey = (): string => `pending/${crypto.randomUUID()}`;

function hasControlCharacters(s: string, allowNewlines: boolean): boolean {
	for (const ch of s) {
		const c = ch.codePointAt(0) ?? 0;
		if (allowNewlines && (c === 10 || c === 9)) continue;
		if (c < 32 || c === 127) return true;
	}
	return false;
}

export type DocumentInput = {
	kind: string;
	title: string;
	documentDate: string;
	description: string;
	restricted: boolean;
	classificationIds: string[];
};

export type ValidDocument = {
	kind: DocKind;
	title: string;
	documentDate: string;
	description: string | null;
	classificationIds: string[];
};

export function validateDocument(input: DocumentInput): Validation<ValidDocument> {
	if (!isDocKind(input.kind))
		return { ok: false, message: 'Choose what kind of document this is.' };
	const title = input.title.replace(/\s+/g, ' ').trim();
	if (!title) return { ok: false, message: 'Enter a title.' };
	if (title.length > DOC_TITLE_MAX)
		return { ok: false, message: `The title can be at most ${DOC_TITLE_MAX} characters.` };
	if (hasControlCharacters(title, false))
		return { ok: false, message: 'The title contains characters that are not allowed.' };
	if (!isValidDate(input.documentDate)) return { ok: false, message: 'Enter a valid date.' };
	const description = input.description.replace(/\r\n?/g, '\n').trim();
	if (description.length > DOC_DESCRIPTION_MAX)
		return {
			ok: false,
			message: `The description can be at most ${DOC_DESCRIPTION_MAX} characters.`
		};
	if (hasControlCharacters(description, true))
		return { ok: false, message: 'The description contains characters that are not allowed.' };
	let classificationIds: string[] = [];
	if (input.restricted) {
		// Only general documents may be limited by classification; the other kinds are controlled by their sections.
		if (input.kind !== 'general')
			return {
				ok: false,
				message: 'Only general documents can be limited to chosen classifications.'
			};
		classificationIds = [...new Set(input.classificationIds.map((x) => x.trim()).filter(Boolean))];
		if (classificationIds.length === 0)
			return {
				ok: false,
				message: 'Choose at least one classification, or switch back to visible to everyone.'
			};
		if (!classificationIds.every(isUuid))
			return { ok: false, message: 'Choose classifications from the list shown.' };
	}
	return {
		ok: true,
		value: {
			kind: input.kind,
			title,
			documentDate: input.documentDate,
			description: description || null,
			classificationIds
		}
	};
}

export type UploadRequest = { kind: string; fileName: string; size: number };
export type ValidUpload = {
	kind: DocKind;
	fileName: string;
	ext: string;
	contentType: string;
	size: number;
};

/** Checks what the browser says about the file before a signed address is issued. The server re-checks the real file later. */
export function validateUploadRequest(input: UploadRequest): Validation<ValidUpload> {
	if (!isDocKind(input.kind))
		return { ok: false, message: 'Choose what kind of document this is.' };
	const contentType = contentTypeForName(input.fileName);
	if (!contentType)
		return {
			ok: false,
			message: 'Only PDF, Word (.docx) and Excel (.xlsx) files can be uploaded.'
		};
	if (!Number.isInteger(input.size) || input.size <= 0)
		return { ok: false, message: 'That file is empty.' };
	if (input.size > MAX_DOCUMENT_BYTES)
		return { ok: false, message: 'That file is larger than 25 MB.' };
	return {
		ok: true,
		value: {
			kind: input.kind,
			fileName: cleanFileName(input.fileName),
			ext: extensionOf(input.fileName),
			contentType,
			size: input.size
		}
	};
}

export type DocStatusFilter = 'all' | 'draft' | 'published';
export const parseStatusFilter = (v: string | null | undefined): DocStatusFilter =>
	v === 'draft' || v === 'published' ? v : 'all';
export const parseKindFilter = (v: string | null | undefined): DocKind | '' =>
	v && isDocKind(v) ? v : '';
