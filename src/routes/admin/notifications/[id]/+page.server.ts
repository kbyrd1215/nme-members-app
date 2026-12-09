import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { guard, requirePermission } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { formString } from '#lib/server/forms.js';
import { DomainError } from '#lib/server/members/errors.js';
import { BODY_MAX, TITLE_MAX, validateEdit } from '#lib/server/notifications/rules.js';
import {
	editNotification,
	getSent,
	withdrawNotification
} from '#lib/server/notifications/service.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NOTICES: Record<string, string> = {
	sent: 'Notification sent.',
	edited: 'Saved. Recipients now see the new text, marked as edited.',
	withdrawn: 'Withdrawn. Recipients no longer see it.'
};

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const a = requirePermission(locals, 'notification.send');
	if (!UUID.test(params.id)) error(404, 'Notification not found');
	const n = await getSent(
		getDb(),
		{ memberId: a.memberId, isAdmin: a.permissions.has('member.view_admin') },
		params.id
	);
	if (!n) error(404, 'Notification not found');
	const key = url.searchParams.get('notice');
	return {
		notice: key ? (NOTICES[key] ?? null) : null,
		limits: { title: TITLE_MAX, body: BODY_MAX },
		n: {
			id: n.id,
			title: n.title,
			body: n.body,
			audienceSummary: n.audienceSummary,
			sender: n.sender,
			createdAt: n.createdAt.toISOString(),
			editedAt: n.editedAt ? n.editedAt.toISOString() : null,
			withdrawnAt: n.withdrawnAt ? n.withdrawnAt.toISOString() : null,
			recipients: n.recipients,
			read: n.read
		}
	};
};

type Ev = RequestEvent<{ id: string }>;

export const actions = {
	edit: guard('notification.send', async (event: Ev, auth) => {
		if (!UUID.test(event.params.id)) error(404, 'Notification not found');
		const f = await event.request.formData();
		const v = validateEdit({ title: formString(f, 'title'), body: formString(f, 'body') });
		if (!v.ok) return fail(400, { message: v.message });
		try {
			await editNotification(
				getDb(),
				{ memberId: auth.memberId, ip: ipOf(event) },
				event.params.id,
				v.value
			);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message });
			throw e;
		}
		redirect(303, `/admin/notifications/${event.params.id}?notice=edited`);
	}),

	withdraw: guard('notification.send', async (event: Ev, auth) => {
		if (!UUID.test(event.params.id)) error(404, 'Notification not found');
		try {
			await withdrawNotification(
				getDb(),
				{ memberId: auth.memberId, ip: ipOf(event) },
				event.params.id
			);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message });
			throw e;
		}
		redirect(303, `/admin/notifications/${event.params.id}?notice=withdrawn`);
	})
} satisfies Actions;
