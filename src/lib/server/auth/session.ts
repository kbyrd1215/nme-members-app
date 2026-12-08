import type { RequestEvent } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { getDb } from '../db/client.js';
import { user as userTable } from '../db/auth-schema.js';
import {
	classification,
	classificationSection,
	member,
	memberRole,
	memberSectionGrant,
	role,
	rolePermission
} from '../db/identity-schema.js';
import { openSections } from '../authz/decide.js';
import { requiresTwoFactor } from '../authz/rules.js';
import { getAuth } from './auth.js';

export type AuthContext = {
	userId: string;
	memberId: string;
	email: string;
	firstName: string;
	lastName: string;
	anonymizedAt: Date | null;
	classificationKey: string;
	roleKeys: string[];
	/** Read from the database on every request, so a change takes effect on the next click. */
	permissions: ReadonlySet<string>;
	/** Sections this member can open: their classification's sections plus personal exceptions. Also read on every request. */
	sections: ReadonlySet<string>;
	twoFactorEnabled: boolean;
	requiresTwoFactor: boolean;
	/** True when 2FA is required but not set up: the hook then sends the member to setup (REQ-AUTH-004). */
	mustSetUpTwoFactor: boolean;
};

/** Returns the signed-in, active member, or null. A deactivated member is treated as signed out even if a session survived. */
export async function getSession(event: RequestEvent): Promise<AuthContext | null> {
	const result = await getAuth().api.getSession({ headers: event.request.headers });
	if (!result?.user) return null;

	const db = getDb();
	const rows = await db
		.select({
			memberId: member.id,
			classificationId: member.classificationId,
			status: member.status,
			firstName: member.firstName,
			lastName: member.lastName,
			anonymizedAt: member.anonymizedAt,
			classificationKey: classification.key,
			classificationRequires: classification.requires2fa,
			email: userTable.email,
			twoFactorEnabled: userTable.twoFactorEnabled
		})
		.from(member)
		.innerJoin(classification, eq(member.classificationId, classification.id))
		.innerJoin(userTable, eq(member.userId, userTable.id))
		.where(eq(member.userId, result.user.id))
		.limit(1);
	const m = rows[0];
	if (!m || m.status !== 'active') return null;

	// Three small independent reads, run together. Nothing here is cached between requests.
	const [grants, classSections, exceptions] = await Promise.all([
		db
			.select({
				roleKey: role.key,
				roleRequires: role.requires2fa,
				permissionKey: rolePermission.permissionKey
			})
			.from(memberRole)
			.innerJoin(role, eq(memberRole.roleId, role.id))
			.leftJoin(rolePermission, eq(rolePermission.roleId, role.id))
			.where(eq(memberRole.memberId, m.memberId)),
		db
			.select({ key: classificationSection.sectionKey })
			.from(classificationSection)
			.where(eq(classificationSection.classificationId, m.classificationId)),
		db
			.select({ key: memberSectionGrant.sectionKey })
			.from(memberSectionGrant)
			.where(eq(memberSectionGrant.memberId, m.memberId))
	]);

	const roleKeys = [...new Set(grants.map((g) => g.roleKey))];
	const permissions = new Set(grants.flatMap((g) => (g.permissionKey ? [g.permissionKey] : [])));
	const roleRequires = [...new Map(grants.map((g) => [g.roleKey, g.roleRequires])).values()];
	const needs2fa = requiresTwoFactor(m.classificationRequires, roleRequires);
	const has2fa = m.twoFactorEnabled === true;

	return {
		userId: result.user.id,
		memberId: m.memberId,
		email: m.email,
		firstName: m.firstName,
		lastName: m.lastName,
		anonymizedAt: m.anonymizedAt,
		classificationKey: m.classificationKey,
		roleKeys,
		permissions,
		sections: openSections(
			classSections.map((c) => c.key),
			exceptions.map((e) => e.key)
		),
		twoFactorEnabled: has2fa,
		requiresTwoFactor: needs2fa,
		mustSetUpTwoFactor: needs2fa && !has2fa
	};
}
