import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { guard, requirePermission } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { formString } from '#lib/server/forms.js';
import { DomainError } from '#lib/server/members/errors.js';
import {
	BODY_MAX,
	TITLE_MAX,
	validateNotification,
	type NotificationInput
} from '#lib/server/notifications/rules.js';
import {
	listAudienceOptions,
	previewAudience,
	sendNotification
} from '#lib/server/notifications/service.js';

export const load: PageServerLoad = async ({ locals }) => {
	requirePermission(locals, 'notification.send');
	return {
		options: await listAudienceOptions(getDb()),
		limits: { title: TITLE_MAX, body: BODY_MAX }
	};
};

/** Reads the form into the same shape for both steps, so "Send" re-checks everything the "Check" step checked. */
function readForm(f: FormData): NotificationInput {
	return {
		title: formString(f, 'title'),
		body: formString(f, 'body'),
		mode: formString(f, 'mode'),
		classificationIds: f.getAll('classification').map(String),
		roleIds: f.getAll('role').map(String),
		memberIds: f.getAll('member').map(String)
	};
}

export const actions = {
	review: guard('notification.send', async ({ request }) => {
		const input = readForm(await request.formData());
		const v = validateNotification(input);
		if (!v.ok) return fail(400, { message: v.message, values: input });
		try {
			const p = await previewAudience(getDb(), v.value);
			// values: the original input, so Back can refill the form exactly as it was typed.
			return { values: input, review: { values: v.value, count: p.count, summary: p.summary } };
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values: input });
			throw e;
		}
	}),

	send: guard('notification.send', async (event, auth) => {
		const input = readForm(await event.request.formData());
		const v = validateNotification(input);
		if (!v.ok) return fail(400, { message: v.message, values: input });
		let id: string;
		try {
			id = (await sendNotification(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, v.value))
				.id;
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values: input });
			throw e;
		}
		redirect(303, `/admin/notifications/${id}?notice=sent`);
	})
} satisfies Actions;
