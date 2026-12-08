// Idempotent. Run with `npm run db:seed`. It adds what is missing and never undoes an administrator's choices:
// - defaults for a section or permission are applied only when that section or permission is first created;
// - the code-defined flags (is_system) are refreshed, because they describe the code, not a choice.
import { inArray } from 'drizzle-orm';
import type { NeonDatabase } from 'drizzle-orm/neon-serverless';
import {
	classification,
	classificationSection,
	permission,
	role,
	rolePermission,
	section
} from '../db/identity-schema.js';
import {
	CLASSIFICATIONS,
	DEFAULT_CLASSIFICATION_SECTIONS,
	DEFAULT_ROLE_PERMISSIONS,
	LOCKED_ROLE_KEY,
	PERMISSIONS,
	ROLES,
	SECTIONS
} from './seed-data.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function seedAuthz(db: NeonDatabase<any>): Promise<void> {
	await db
		.insert(classification)
		.values(CLASSIFICATIONS.map((c) => ({ ...c })))
		.onConflictDoNothing();
	await db
		.insert(role)
		.values(ROLES.map((r) => ({ ...r })))
		.onConflictDoNothing();

	// Refresh code-defined protection flags on rows that already existed (they were created before the columns did).
	await db
		.update(classification)
		.set({ isSystem: true })
		.where(
			inArray(
				classification.key,
				CLASSIFICATIONS.map((c) => c.key)
			)
		);
	await db
		.update(role)
		.set({ isSystem: true })
		.where(
			inArray(
				role.key,
				ROLES.map((r) => r.key)
			)
		);

	const classifications = await db
		.select({ id: classification.id, key: classification.key })
		.from(classification);
	const roles = await db.select({ id: role.id, key: role.key }).from(role);

	// Sections: defaults only for sections created in this run.
	const newSections = await db
		.insert(section)
		.values(SECTIONS.map((s) => ({ ...s })))
		.onConflictDoNothing()
		.returning({ key: section.key });
	const sectionRows = newSections.flatMap((s) =>
		classifications.flatMap((c) =>
			(DEFAULT_CLASSIFICATION_SECTIONS[c.key] ?? []).includes(s.key)
				? [{ classificationId: c.id, sectionKey: s.key }]
				: []
		)
	);
	if (sectionRows.length)
		await db.insert(classificationSection).values(sectionRows).onConflictDoNothing();

	// Permissions: defaults only for permissions created in this run. The System Administrator always gets all of them.
	const newPermissions = await db
		.insert(permission)
		.values(PERMISSIONS.map((p) => ({ ...p })))
		.onConflictDoNothing()
		.returning({ key: permission.key });
	const all = await db.select({ key: permission.key }).from(permission);
	const grants: { roleId: string; permissionKey: string }[] = [];
	for (const r of roles) {
		if (r.key === LOCKED_ROLE_KEY) {
			for (const p of all) grants.push({ roleId: r.id, permissionKey: p.key });
		} else {
			const defaults = DEFAULT_ROLE_PERMISSIONS[r.key] ?? [];
			for (const p of newPermissions)
				if (defaults.includes(p.key)) grants.push({ roleId: r.id, permissionKey: p.key });
		}
	}
	if (grants.length) await db.insert(rolePermission).values(grants).onConflictDoNothing();
}
