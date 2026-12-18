import { redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { requireSignedIn } from '#lib/server/authz/guard.js';
import { shortcutsFor } from '#lib/dashboard/shortcuts.js';
import { getDb } from '#lib/server/db/client.js';
import { dismissSetupPrompt, showSetupPrompt } from '#lib/server/dashboard/service.js';
import { listForMember, unreadCount } from '#lib/server/notifications/service.js';
import { eventViewer, upcomingEvents } from '#lib/server/events/visible.js';
import { forumViewer, recentTopics } from '#lib/server/forum/visible.js';
import { raceViewer, upcomingRaces } from '#lib/server/races/visible.js';
import { contentViewer, recentPublished } from '#lib/server/content/visible.js';
import { randomActiveQuote } from '#lib/server/quotes/service.js';

// The member dashboard (REQ-DASH-001 to 006). Everything here is the signed-in member's own data or content every member may see.
export const load: PageServerLoad = async ({ locals }) => {
	const a = requireSignedIn(locals);
	const db = getDb();
	const viewer = { memberId: a.memberId, isAdmin: a.permissions.has('member.view_admin') };
	const canSeeCalendar = a.sections.has('calendar');
	const canSeeRaces = a.sections.has('races');
	const canSeeForum = a.sections.has('forum');
	const canSeeNews = a.sections.has('news_blog');
	const [inbox, unread, quote, setup, events, races, discussions, news] = await Promise.all([
		listForMember(db, viewer, { filter: 'all', page: 1, pageSize: 2 }),
		unreadCount(db, a.memberId),
		randomActiveQuote(db),
		showSetupPrompt(db, a.memberId),
		canSeeCalendar ? upcomingEvents(db, eventViewer(a), 3) : Promise.resolve([]),
		canSeeRaces ? upcomingRaces(db, raceViewer(a), 3) : Promise.resolve([]),
		canSeeForum ? recentTopics(db, forumViewer(a), 5) : Promise.resolve([]),
		canSeeNews ? recentPublished(db, contentViewer(a), 3) : Promise.resolve([])
	]);
	return {
		firstName: a.firstName,
		unread,
		latest: inbox.items.map((i) => ({
			id: i.id,
			title: i.title,
			body: i.body,
			sender: i.sender,
			read: i.read,
			createdAt: i.createdAt.toISOString()
		})),
		quote,
		showSetup: setup,
		showEvents: canSeeCalendar,
		events: events.map((e) => ({
			id: e.id,
			title: e.title,
			typeName: e.typeName,
			typeLabel: e.typeLabel,
			typeColor: e.typeColor,
			startsOn: e.startsOn,
			endsOn: e.endsOn,
			startTime: e.startTime,
			endTime: e.endTime,
			location: e.location,
			draft: e.draft,
			rsvpEnabled: e.rsvpEnabled,
			myRsvp: e.myRsvp
		})),
		showForum: canSeeForum,
		discussions,
		showNews: canSeeNews,
		news: news.map((n) => ({
			id: n.id,
			kind: n.kind,
			title: n.title,
			excerpt: n.excerpt,
			dateText: n.dateText
		})),
		showRaces: canSeeRaces,
		races: races.map((r) => ({
			id: r.id,
			name: r.name,
			typeName: r.typeName,
			typeLabel: r.typeLabel,
			typeColor: r.typeColor,
			startsOn: r.startsOn,
			endsOn: r.endsOn,
			location: r.location,
			mine: r.mine
		})),
		shortcuts: shortcutsFor({ sections: a.sections, permissions: a.permissions })
	};
};

export const actions = {
	dismissSetup: async ({ locals }) => {
		const a = requireSignedIn(locals);
		await dismissSetupPrompt(getDb(), a.memberId);
		redirect(303, '/');
	}
} satisfies Actions;
