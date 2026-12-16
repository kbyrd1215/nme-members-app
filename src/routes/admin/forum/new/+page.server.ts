import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { guard, requirePermission } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { readCategoryForm } from '#lib/server/forum/forms.js';
import { validateCategory } from '#lib/server/forum/rules.js';
import {
	createCategory,
	listClassificationChoices,
	listRoleChoices
} from '#lib/server/forum/service.js';
import { DomainError } from '#lib/server/members/errors.js';

export const load: PageServerLoad = async ({ locals }) => {
	requirePermission(locals, 'forum.manage_categories');
	const db = getDb();
	const [classifications, roles] = await Promise.all([
		listClassificationChoices(db),
		listRoleChoices(db)
	]);
	return { classifications, roles };
};

export const actions = {
	create: guard('forum.manage_categories', async (event, auth) => {
		const values = readCategoryForm(await event.request.formData());
		const v = validateCategory(values);
		if (!v.ok) return fail(400, { message: v.message, values });
		try {
			await createCategory(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, v.value);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values });
			throw e;
		}
		redirect(303, '/admin/forum?notice=created');
	})
} satisfies Actions;
