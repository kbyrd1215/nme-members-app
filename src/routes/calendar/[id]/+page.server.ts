import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { requireSection } from '#lib/server/authz/guard.js';
import { getDb } from '#lib/server/db/client.js';
import { isRsvpChoice, rsvpOpen } from '#lib/events/calendar.js';
import { clubNow } from '#lib/events/dates.js';
import { isUuid } from '#lib/server/events/rules.js';
import { eventViewer, getVisibleEvent, rsvpView, setMyRsvp } from '#lib/server/events/visible.js';
import { formString } from '#lib/server/forms.js';
import { DomainError } from '#lib/server/members/errors.js';

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const a = requireSection(locals, 'calendar');
	// A bad id, a missing event, a draft and an event of a hidden type all give the same answer.
	if (!isUuid(params.id)) error(404, 'Event not found');
	const viewer = eventViewer(a);
	const db = getDb();
	const e = await getVisibleEvent(db, viewer, params.id);
	if (!e) error(404, 'Event not found');
	const now = clubNow();
	const rsvp = e.rsvpEnabled ? await rsvpView(db, viewer, e.id) : null;
	return {
		e,
		rsvp,
		rsvpOpen: !e.draft && rsvpOpen(e, now),
		canManage: viewer.canManage,
		saved: url.searchParams.get('notice') === 'rsvp'
	};
};

type Ev = RequestEvent<{ id: string }>;

async function run(
	event: Ev,
	change: (viewer: ReturnType<typeof eventViewer>, id: string) => Promise<void>
) {
	const a = requireSection(event.locals, 'calendar');
	if (!isUuid(event.params.id)) error(404, 'Event not found');
	try {
		await change(eventViewer(a), event.params.id);
	} catch (e) {
		if (e instanceof DomainError) return fail(400, { message: e.message });
		throw e;
	}
	redirect(303, `/calendar/${event.params.id}?notice=rsvp`);
}

// The member id always comes from the session, never from the form or the URL.
export const actions = {
	rsvp: async (event: Ev) => {
		const choice = formString(await event.request.formData(), 'response');
		if (!isRsvpChoice(choice)) {
			requireSection(event.locals, 'calendar');
			return fail(400, { message: 'Choose Going, Maybe or Can’t go.' });
		}
		return run(event, (viewer, id) => setMyRsvp(getDb(), viewer, id, choice));
	},
	withdraw: async (event: Ev) => run(event, (viewer, id) => setMyRsvp(getDb(), viewer, id, null))
} satisfies Actions;
