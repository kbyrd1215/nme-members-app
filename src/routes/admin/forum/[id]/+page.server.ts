import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { guard, requirePermission } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { readCategoryForm } from '#lib/server/forum/forms.js';
import { isUuid, validateCategory } from '#lib/server/forum/rules.js';
import {
	editCategory,
	getCategoryAdmin,
	listClassificationChoices,
	listRoleChoices,
	setCategoryRetired
} from '#lib/server/forum/service.js';
import { DomainError } from '#lib/server/members/errors.js';

const NOTICES: Record<string, string> = {
	saved: 'Saved.',
	retired: 'Category retired. It is hidden from members; its discussions are kept.',
	restored: 'Category restored.'
};

export const load: PageServerLoad = async ({ locals, params, url }) => {
	requirePermission(locals, 'forum.manage_categories');
	if (!isUuid(params.id)) error(404, 'Category not found');
	const db = getDb();
	const [c, classifications, roles] = await Promise.all([
		getCategoryAdmin(db, params.id),
		listClassificationChoices(db),
		listRoleChoices(db)
	]);
	if (!c) error(404, 'Category not found');
	const key = url.searchParams.get('notice');
	return { c, classifications, roles, notice: key ? (NOTICES[key] ?? null) : null };
};

type Ev = RequestEvent<{ id: string }>;
function check(event: Ev) {
	if (!isUuid(event.params.id)) error(404, 'Category not found');
	return event.params.id;
}

export const actions = {
	save: guard('forum.manage_categories', async (event: Ev, auth) => {
		const id = check(event);
		const values = readCategoryForm(await event.request.formData());
		const v = validateCategory(values);
		if (!v.ok) return fail(400, { message: v.message, values });
		try {
			await editCategory(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, id, v.value);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values });
			throw e;
		}
		redirect(303, `/admin/forum/${id}?notice=saved`);
	}),

	retire: guard('forum.manage_categories', async (event: Ev, auth) => {
		const id = check(event);
		try {
			await setCategoryRetired(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, id, true);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values: null });
			throw e;
		}
		redirect(303, `/admin/forum/${id}?notice=retired`);
	}),

	restore: guard('forum.manage_categories', async (event: Ev, auth) => {
		const id = check(event);
		try {
			await setCategoryRetired(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, id, false);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values: null });
			throw e;
		}
		redirect(303, `/admin/forum/${id}?notice=restored`);
	})
} satisfies Actions;
