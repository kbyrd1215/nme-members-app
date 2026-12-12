import type { PageServerLoad } from './$types';
import { requireSection } from '#lib/server/authz/guard.js';
import { getDb } from '#lib/server/db/client.js';
import {
	firstOfMonth,
	lastOfMonth,
	monthGrid,
	monthKey,
	monthTitle,
	parseMonth,
	parseView,
	shiftMonth
} from '#lib/events/calendar.js';
import { clubToday } from '#lib/events/dates.js';
import { eventsInRange, eventViewer, visibleTypes } from '#lib/server/events/visible.js';

/** ?month=YYYY-MM, or the month and year pickers (?m=3&y=2027). */
function monthParam(url: URL): string | null {
	const direct = url.searchParams.get('month');
	if (direct) return direct;
	const m = Number(url.searchParams.get('m'));
	const y = Number(url.searchParams.get('y'));
	return Number.isInteger(m) && Number.isInteger(y) && m >= 1 && m <= 12
		? `${y}-${String(m).padStart(2, '0')}`
		: null;
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const a = requireSection(locals, 'calendar');
	const today = clubToday();
	const month = parseMonth(monthParam(url), today);
	const weeks = monthGrid(month);
	const from = weeks[0][0].date;
	const to = weeks[weeks.length - 1][6].date;
	const viewer = eventViewer(a);
	const db = getDb();
	const [events, types] = await Promise.all([
		eventsInRange(db, viewer, from, to),
		visibleTypes(db, viewer)
	]);
	return {
		today,
		view: parseView(url.searchParams.get('view')),
		month: {
			key: monthKey(month),
			title: monthTitle(month),
			year: month.year,
			number: month.month,
			first: firstOfMonth(month),
			last: lastOfMonth(month)
		},
		prev: monthKey(shiftMonth(month, -1)),
		next: monthKey(shiftMonth(month, 1)),
		weeks,
		events,
		types,
		canManage: viewer.canManage
	};
};
