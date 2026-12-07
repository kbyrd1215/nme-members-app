// Pure authorization rules. Server code applies them; nothing in the browser is trusted.

export type PermissionSet = ReadonlySet<string>;

export function hasPermission(perms: PermissionSet, key: string): boolean {
	return perms.has(key);
}

/** Two-factor is required when the classification OR any held role asks for it (D-02). */
export function requiresTwoFactor(
	classificationRequires: boolean,
	roleRequires: boolean[]
): boolean {
	return classificationRequires || roleRequires.some(Boolean);
}

/** You can only grant or remove a role whose permissions you already hold, so nobody can promote themselves. */
export function canManageRole(actorPerms: PermissionSet, rolePerms: readonly string[]): boolean {
	return rolePerms.every((p) => actorPerms.has(p));
}

export function diffRoles(current: readonly string[], wanted: readonly string[]) {
	const cur = new Set(current);
	const want = new Set(wanted);
	return {
		added: [...want].filter((k) => !cur.has(k)).sort(),
		removed: [...cur].filter((k) => !want.has(k)).sort()
	};
}
