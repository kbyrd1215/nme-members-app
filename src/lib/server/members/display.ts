// The ONLY place that decides how a member's name is shown (REQ-USER-009, S-03).
// Every screen, now and in later phases, must call displayName(); nothing else may join first and last name.

export const ANONYMOUS_LABEL = 'Anonymous member';

export type NameFields = {
	id: string;
	firstName: string;
	lastName: string;
	anonymizedAt: Date | null;
};
export type Viewer = { memberId: string; isAdmin: boolean } | null;

export function realName(m: Pick<NameFields, 'firstName' | 'lastName'>): string {
	return `${m.firstName} ${m.lastName}`.trim();
}

/**
 * Anonymized members appear as "Anonymous member" to everyone except administrators and themselves.
 * An administrator is a viewer who holds member.view_admin.
 */
export function displayName(m: NameFields, viewer: Viewer): string {
	if (m.anonymizedAt === null) return realName(m);
	if (viewer && (viewer.isAdmin || viewer.memberId === m.id)) return realName(m);
	return ANONYMOUS_LABEL;
}
