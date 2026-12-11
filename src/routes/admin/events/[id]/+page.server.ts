import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { guard, requirePermission } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { isValidDate } from '#lib/events/dates.js';
import { readEventForm } from '#lib/server/events/forms.js';
import { isUuid, validateEvent } from '#lib/server/events/rules.js';
import {
	deleteEvent,
	duplicateEvent,
	getEventAdmin,
	listRsvpsForManager,
	listTypeOptions,
	setEventPublished,
	updateEvent
} from '#lib/server/events/service.js';
import { formString } from '#lib/server/forms.js';
import { DomainError } from '#lib/server/members/errors.js';

const NOTICES: Record<string, string> = {
	created: 'Event saved as a draft. Publish it when it is ready for members.',
	saved: 'Saved.',
	published: 'Published. Members can now see it.',
	unpublished: 'Unpublished. Members can no longer see it.'
};

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const a = requirePermission(locals, 'event.manage');
	if (!isUuid(params.id)) error(404, 'Event not found');
	const db = getDb();
	const e = await getEventAdmin(db, params.id);
	if (!e) error(404, 'Event not found');
	const [types, rsvps] = await Promise.all([
		listTypeOptions(db, e.eventTypeId),
		listRsvpsForManager(
			db,
			{ memberId: a.memberId, isAdmin: a.permissions.has('member.view_admin') },
			e.id
		)
	]);
	const key = url.searchParams.get('notice');
	return {
		e,
		types,
		rsvps,
		canDelete: a.permissions.has('event.delete'),
		notice: key ? (NOTICES[key] ?? null) : null
	};
};

type Ev = RequestEvent<{ id: string }>;

function check(event: Ev) {
	if (!isUuid(event.params.id)) error(404, 'Event not found');
	return event.params.id;
}

export const actions = {
	save: guard('event.manage', async (event: Ev, auth) => {
		const id = check(event);
		const values = readEventForm(await event.request.formData());
		const v = validateEvent(values);
		if (!v.ok) return fail(400, { message: v.message, values });
		try {
			await updateEvent(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, id, v.value);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values });
			throw e;
		}
		redirect(303, `/admin/events/${id}?notice=saved`);
	}),

	publish: guard('event.manage', async (event: Ev, auth) => {
		const id = check(event);
		try {
			await setEventPublished(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, id, true);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values: null });
			throw e;
		}
		redirect(303, `/admin/events/${id}?notice=published`);
	}),

	unpublish: guard('event.manage', async (event: Ev, auth) => {
		const id = check(event);
		try {
			await setEventPublished(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, id, false);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values: null });
			throw e;
		}
		redirect(303, `/admin/events/${id}?notice=unpublished`);
	}),

	duplicate: guard('event.manage', async (event: Ev, auth) => {
		const id = check(event);
		const date = formString(await event.request.formData(), 'newDate');
		if (!isValidDate(date))
			return fail(400, { message: 'Choose a valid date for the copy.', values: null });
		let newId: string;
		try {
			newId = await duplicateEvent(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, id, date);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values: null });
			throw e;
		}
		redirect(303, `/admin/events/${newId}?notice=created`);
	}),

	delete: guard('event.delete', async (event: Ev, auth) => {
		const id = check(event);
		try {
			await deleteEvent(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, id);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values: null });
			throw e;
		}
		redirect(303, '/admin/events?notice=deleted');
	})
} satisfies Actions;
