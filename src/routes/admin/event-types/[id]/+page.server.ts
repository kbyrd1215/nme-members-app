import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { guard, requirePermission } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { PALETTE } from '#lib/events/palette.js';
import { isUuid, validateEventType } from '#lib/server/events/rules.js';
import {
	countPublishedOfType,
	editEventType,
	getEventType,
	listClassificationOptions,
	setEventTypeRetired
} from '#lib/server/events/service.js';
import { formString } from '#lib/server/forms.js';
import { DomainError } from '#lib/server/members/errors.js';

const NOTICES: Record<string, string> = {
	saved: 'Saved.',
	retired: 'Event type retired. Existing events keep it; it cannot be chosen for new events.',
	restored: 'Event type restored.'
};

export const load: PageServerLoad = async ({ locals, params, url }) => {
	requirePermission(locals, 'event.manage_types');
	if (!isUuid(params.id)) error(404, 'Event type not found');
	const db = getDb();
	const t = await getEventType(db, params.id);
	if (!t) error(404, 'Event type not found');
	const [classifications, published] = await Promise.all([
		listClassificationOptions(db),
		countPublishedOfType(db, t.id)
	]);
	const key = url.searchParams.get('notice');
	return {
		t,
		classifications,
		publishedEvents: published,
		palette: PALETTE,
		notice: key ? (NOTICES[key] ?? null) : null
	};
};

type Ev = RequestEvent<{ id: string }>;
function check(event: Ev) {
	if (!isUuid(event.params.id)) error(404, 'Event type not found');
	return event.params.id;
}

export const actions = {
	save: guard('event.manage_types', async (event: Ev, auth) => {
		const id = check(event);
		const f = await event.request.formData();
		const values = {
			name: formString(f, 'name'),
			shortLabel: formString(f, 'shortLabel'),
			color: formString(f, 'color'),
			sortOrder: formString(f, 'sortOrder'),
			restricted: formString(f, 'visibility') === 'restricted',
			classificationIds: f
				.getAll('classificationIds')
				.filter((x): x is string => typeof x === 'string')
		};
		const v = validateEventType(values);
		if (!v.ok) return fail(400, { message: v.message, values });
		try {
			await editEventType(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, id, v.value);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values });
			throw e;
		}
		redirect(303, `/admin/event-types/${id}?notice=saved`);
	}),

	retire: guard('event.manage_types', async (event: Ev, auth) => {
		const id = check(event);
		try {
			await setEventTypeRetired(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, id, true);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values: null });
			throw e;
		}
		redirect(303, `/admin/event-types/${id}?notice=retired`);
	}),

	restore: guard('event.manage_types', async (event: Ev, auth) => {
		const id = check(event);
		try {
			await setEventTypeRetired(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, id, false);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values: null });
			throw e;
		}
		redirect(303, `/admin/event-types/${id}?notice=restored`);
	})
} satisfies Actions;
