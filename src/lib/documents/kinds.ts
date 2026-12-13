// The four kinds of club document (Phase 6). Browser-safe: pages use the labels; the server uses the rest.
export type DocKind = 'bylaws' | 'general' | 'minutes' | 'financial';

export const DOC_KINDS: readonly DocKind[] = ['bylaws', 'general', 'minutes', 'financial'];

export const KIND_LABELS: Record<DocKind, string> = {
	bylaws: 'Bylaws',
	general: 'General document',
	minutes: 'Board meeting minutes',
	financial: 'Financial statement'
};

/** The permission that lets someone manage documents of each kind. Holding one never covers another kind. */
export const MANAGE_PERMISSION: Record<DocKind, string> = {
	bylaws: 'document.manage',
	general: 'document.manage',
	minutes: 'minutes.manage',
	financial: 'financial.manage'
};

/** The section a member must hold to see documents of each kind. */
export const SECTION_FOR_KIND: Record<DocKind, string> = {
	bylaws: 'club_documents',
	general: 'club_documents',
	minutes: 'board_minutes',
	financial: 'financial_statements'
};

export const isDocKind = (s: string): s is DocKind => (DOC_KINDS as readonly string[]).includes(s);

/** What the date field means for each kind. */
export const DATE_LABELS: Record<DocKind, string> = {
	bylaws: 'Date of this version',
	general: 'Document date',
	minutes: 'Meeting date',
	financial: 'Period end date'
};

/** The kinds a person may manage, from the permissions they hold. Holding one kind's permission never covers another kind. */
export function manageableKinds(permissions: ReadonlySet<string>): DocKind[] {
	return DOC_KINDS.filter((k) => permissions.has(MANAGE_PERMISSION[k]));
}
