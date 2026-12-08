// The one place that decides. Pure (no database, no SvelteKit), so it is unit tested directly, and the
// effective-access screen uses the same functions as the server (decision P2-10).

export type Need = { section?: string; permission?: string };
export type Subject = { permissions: ReadonlySet<string>; sections: ReadonlySet<string> };

/** Deny by default: a need with neither a section nor a permission is refused. */
export function decide(subject: Subject, need: Need): boolean {
	if (!need.section && !need.permission) return false;
	if (need.section && !subject.sections.has(need.section)) return false;
	if (need.permission && !subject.permissions.has(need.permission)) return false;
	return true;
}

/** Sections a member can open: those ticked for their classification plus their personal exceptions. */
export function openSections(
	viaClassification: readonly string[],
	viaException: readonly string[]
): Set<string> {
	return new Set([...viaClassification, ...viaException]);
}
