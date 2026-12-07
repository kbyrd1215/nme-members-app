// Idempotent: inserts what is missing and never overwrites. Run with `npm run db:seed`.
import type { NeonDatabase } from 'drizzle-orm/neon-serverless';
import { classification, permission, role, rolePermission } from '../db/identity-schema.js';
import { CLASSIFICATIONS, PERMISSIONS, ROLES, ROLE_PERMISSIONS } from './seed-data.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function seedAuthz(db: NeonDatabase<any>): Promise<void> {
	await db
		.insert(classification)
		.values([...CLASSIFICATIONS])
		.onConflictDoNothing();
	await db
		.insert(role)
		.values([...ROLES])
		.onConflictDoNothing();
	await db
		.insert(permission)
		.values([...PERMISSIONS])
		.onConflictDoNothing();

	const roles = await db.select({ id: role.id, key: role.key }).from(role);
	const rows = roles.flatMap((r) =>
		(ROLE_PERMISSIONS[r.key] ?? []).map((permissionKey) => ({ roleId: r.id, permissionKey }))
	);
	if (rows.length > 0) await db.insert(rolePermission).values(rows).onConflictDoNothing();
}
