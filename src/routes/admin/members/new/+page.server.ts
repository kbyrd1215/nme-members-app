import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import type { Actions, PageServerLoad } from './$types';
import { requirePermission, guard } from '#lib/server/authz/guard.js';
import { canManageRole } from '#lib/server/authz/rules.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { formString } from '#lib/server/forms.js';
import { DomainError } from '#lib/server/members/errors.js';
import {
	createMember,
	listClassifications,
	listRolesWithPermissions
} from '#lib/server/members/service.js';

export const load: PageServerLoad = async ({ locals }) => {
	const a = requirePermission(locals, 'member.create');
	const db = getDb();
	const roles = await listRolesWithPermissions(db);
	return {
		classifications: (await listClassifications(db)).map((c) => ({ key: c.key, name: c.name })),
		roles: roles.map((r) => ({
			key: r.key,
			name: r.name,
			description: r.description,
			assignable:
				a.permissions.has('member.assign_role') && canManageRole(a.permissions, r.permissionKeys)
		}))
	};
};

const schema = z.object({
	firstName: z.string().trim().min(1, 'Enter a first name.').max(80),
	lastName: z.string().trim().min(1, 'Enter a last name.').max(80),
	email: z.string().trim().email('Enter a valid email address.').max(254),
	classification: z.string().min(1, 'Choose a classification.'),
	joinedOn: z.string().min(1, 'Enter the date the member joined the club.')
});

export const actions = {
	default: guard('member.create', async (event, auth) => {
		const form = await event.request.formData();
		const values = {
			firstName: formString(form, 'firstName'),
			lastName: formString(form, 'lastName'),
			email: formString(form, 'email'),
			classification: formString(form, 'classification'),
			joinedOn: formString(form, 'joinedOn')
		};
		const parsed = schema.safeParse(values);
		if (!parsed.success) return fail(400, { message: parsed.error.issues[0].message, values });
		const roleKeys = form.getAll('roles').map(String);

		let result: { memberId: string; emailSent: boolean };
		try {
			result = await createMember(
				getDb(),
				{ memberId: auth.memberId, ip: ipOf(event) },
				auth.permissions,
				{
					email: parsed.data.email,
					firstName: parsed.data.firstName,
					lastName: parsed.data.lastName,
					classificationKey: parsed.data.classification,
					joinedOn: parsed.data.joinedOn,
					roleKeys
				}
			);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values });
			throw e;
		}
		redirect(
			303,
			`/admin/members/${result.memberId}?notice=${result.emailSent ? 'created' : 'created-noemail'}`
		);
	})
} satisfies Actions;
