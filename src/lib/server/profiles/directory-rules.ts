// Pure rules for the directory query string. Tested in directory-rules.test.ts.
export const DIRECTORY_PAGE_SIZE = 24;
export const MIN_SEARCH_LENGTH = 2;

/** Escapes LIKE wildcards so a search for "%" or "_" is a literal search. */
export function escapeLike(s: string): string {
	return s.replace(/[\\%_]/g, (c) => '\\' + c);
}

export type DirectoryQuery = { q: string; classification: string; page: number; tooShort: boolean };

export function parseDirectoryQuery(params: {
	q?: string | null;
	classification?: string | null;
	page?: string | null;
}): DirectoryQuery {
	const q = (params.q ?? '').replace(/\s+/g, ' ').trim().slice(0, 60);
	const tooShort = q.length > 0 && q.length < MIN_SEARCH_LENGTH;
	const pageNum = Math.floor(Number(params.page ?? '1'));
	return {
		q: tooShort ? '' : q,
		classification: (params.classification ?? '').trim().slice(0, 60),
		page: Number.isFinite(pageNum) && pageNum >= 1 ? Math.min(pageNum, 1000) : 1,
		tooShort
	};
}

/** Initials for the photograph placeholder. */
export function initials(first: string, last: string): string {
	return ((first.trim()[0] ?? '') + (last.trim()[0] ?? '')).toUpperCase() || '?';
}
