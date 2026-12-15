import type { PageServerLoad } from './$types';
import { requireSection } from '#lib/server/authz/guard.js';
import { getDb } from '#lib/server/db/client.js';
import { parsePage } from '#lib/server/events/rules.js';
import { isUuid } from '#lib/server/races/rules.js';
import {
	filterOptions,
	listRaces,
	parseView,
	parseYear,
	raceViewer
} from '#lib/server/races/visible.js';

// Races list (REQ-RACE): Upcoming and Completed, with filters. "My history" is the same list with member=me.
export const load: PageServerLoad = async ({ locals, url }) => {
	const a = requireSection(locals, 'races');
	const viewer = raceViewer(a);
	const view = parseView(url.searchParams.get('view'));
	const memberParam = url.searchParams.get('member') ?? '';
	const memberId = memberParam === 'me' ? a.memberId : isUuid(memberParam) ? memberParam : '';
	const typeParam = url.searchParams.get('type') ?? '';
	const filters = {
		view,
		q: (url.searchParams.get('q') ?? '').trim().slice(0, 100),
		typeId: isUuid(typeParam) ? typeParam : '',
		memberId,
		year: view === 'completed' ? parseYear(url.searchParams.get('year')) : '',
		distance: (url.searchParams.get('distance') ?? '').trim().slice(0, 40),
		page: parsePage(url.searchParams.get('page'))
	};
	const db = getDb();
	const [list, options] = await Promise.all([
		listRaces(db, viewer, filters),
		filterOptions(db, viewer)
	]);
	const members =
		options.members.some((m) => m.id === memberId) || !memberId
			? options.members
			: [
					{ id: memberId, name: memberId === a.memberId ? 'Me' : 'Selected member' },
					...options.members
				];
	return {
		filters,
		rows: list.rows,
		total: list.total,
		page: list.page,
		pages: list.pages,
		types: options.types,
		years: options.years,
		members,
		distances: options.distances,
		isMine: memberId === a.memberId,
		notice: url.searchParams.get('notice') === 'deleted' ? 'Race deleted.' : null
	};
};
