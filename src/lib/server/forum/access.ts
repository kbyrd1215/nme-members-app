// THE rule for who may do what in a forum category (Phase 8, REQ-FORUM-004, 005, 017). Pure: no database, tested in access.test.ts.
// The caller has already required the Forum section; this decides only about one category.

export type ForumViewerFacts = { classificationId: string; roleIds: ReadonlySet<string> };

export type CategoryRules = {
	viewAll: boolean;
	viewClassificationIds: readonly string[];
	viewRoleIds: readonly string[];
	/** Empty means anyone who can view the category may start discussions. */
	startRoleIds: readonly string[];
	moderateRoleIds: readonly string[];
};

export type CategoryAccess = { canView: boolean; canStart: boolean; canModerate: boolean };

const holdsAny = (roleIds: ReadonlySet<string>, listed: readonly string[]) =>
	listed.some((r) => roleIds.has(r));

export function categoryAccess(viewer: ForumViewerFacts, rules: CategoryRules): CategoryAccess {
	// Deny by default: nothing set means nobody.
	const canView =
		rules.viewAll ||
		rules.viewClassificationIds.includes(viewer.classificationId) ||
		holdsAny(viewer.roleIds, rules.viewRoleIds);
	if (!canView) return { canView: false, canStart: false, canModerate: false };
	const canStart = rules.startRoleIds.length === 0 || holdsAny(viewer.roleIds, rules.startRoleIds);
	// A moderator must also be able to view the category, so a role listed for a private category gives nothing to an outsider.
	const canModerate = holdsAny(viewer.roleIds, rules.moderateRoleIds);
	return { canView, canStart, canModerate };
}
