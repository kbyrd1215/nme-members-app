import { PERMISSION_GROUPS } from '../authz/seed-data.js';

/** Groups the catalogue by functional area for display. A permission the signed-in admin does not hold is flagged canGrant: false. */
export function groupPermissions(
	catalogue: { key: string; description: string }[],
	held: ReadonlySet<string>
) {
	const groups = new Map<
		string,
		{ name: string; items: { key: string; description: string; canGrant: boolean }[] }
	>();
	for (const p of catalogue) {
		const g = p.key.split('.')[0];
		let entry = groups.get(g);
		if (!entry) {
			entry = { name: PERMISSION_GROUPS[g] ?? g, items: [] };
			groups.set(g, entry);
		}
		entry.items.push({ ...p, canGrant: held.has(p.key) });
	}
	return [...groups.values()];
}
