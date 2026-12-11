import type { PageServerLoad } from './$types';
import { requirePermission } from '#lib/server/authz/guard.js';
import { getDb } from '#lib/server/db/client.js';
import { clubToday, eventStatus } from '#lib/events/dates.js';
import {
	isUuid,
	optionalDate,
	parsePage,
	parseStatusFilter,
	parseWhen
} from '#lib/server/events/rules.js';
import { listEventsAdmin, listEventTypes } from '#lib/server/events/service.js';

export const load: PageServerLoad = async ({ locals, url }) => {
	const a = requirePermission(locals, 'event.manage');
	const db = getDb();
	const today = clubToday();
	const typeParam = url.searchParams.get('type') ?? '';
	const filters = {
		q: (url.searchParams.get('q') ?? '').slice(0, 100),
		typeId: isUuid(typeParam) ? typeParam : '',
		from: optionalDate(url.searchParams.get('from')),
		to: optionalDate(url.searchParams.get('to')),
		status: parseStatusFilter(url.searchParams.get('status')),
		when: parseWhen(url.searchParams.get('when')),
		page: parsePage(url.searchParams.get('page'))
	};
	const [r, types] = await Promise.all([
		listEventsAdmin(db, { ...filters, today }),
		listEventTypes(db)
	]);
	const key = url.searchParams.get('notice');
	return {
		filters,
		types: types.map((t) => ({ id: t.id, name: t.name })),
		page: r.page,
		pages: r.pages,
		total: r.total,
		canDelete: a.permissions.has('event.delete'),
		notice: key === 'deleted' ? 'Event deleted.' : null,
		rows: r.rows.map((e) => ({
			id: e.id,
			title: e.title,
			typeName: e.typeName,
			typeLabel: e.typeLabel,
			typeColor: e.typeColor,
			startsOn: e.startsOn,
			endsOn: e.endsOn,
			startTime: e.startTime,
			endTime: e.endTime,
			published: e.published,
			when: eventStatus(e, today),
			rsvpEnabled: e.rsvpEnabled,
			responses: e.responses
		}))
	};
};
