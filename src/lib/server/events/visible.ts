// THE ONLY way member-facing pages read events (Phase 5b, REQ-CAL). Hidden events must behave as "not found" everywhere:
// the calendar, the agenda, the legend, "+N more", the event page, RSVP and the dashboard all come through here.
//
// A member sees an event when it is published AND its type is visible to their classification. Event Managers (event.manage)
// see every type and also drafts (marked as drafts). Nothing outside this file may query the event tables for a member.
import { and, asc, count, eq, isNotNull, isNull, lte, sql, type SQL } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import {
	event,
	eventRsvp,
	eventType,
	eventTypeClassification,
	member
} from '../db/identity-schema.js';
import { DomainError } from '../members/errors.js';
import { displayName } from '../members/display.js';
import { isRsvpChoice, rsvpOpen, type RsvpChoice } from '../../events/calendar.js';
import { clubNow, normalizeTime, type ClubNow } from '../../events/dates.js';

export type EventViewer = { memberId: string; canManage: boolean; isAdmin: boolean };

/** A type with no classification rows is open to everyone; otherwise the viewer's classification must be listed. */
function typeVisibleTo(memberId: string): SQL {
	return sql`(
		not exists (select 1 from ${eventTypeClassification} etc where etc.event_type_id = ${event.eventTypeId})
		or exists (
			select 1 from ${eventTypeClassification} etc2
			join ${member} m on m.classification_id = etc2.classification_id
			where etc2.event_type_id = ${event.eventTypeId} and m.id = ${memberId}
		)
	)`;
}

/** The one visibility rule. Managers see drafts and every type; everyone else sees published events of visible types. */
export function visibleCondition(v: EventViewer): SQL | undefined {
	if (v.canManage) return undefined;
	return and(isNotNull(event.publishedAt), typeVisibleTo(v.memberId));
}

const lastDaySql = sql`coalesce(${event.endsOn}, ${event.startsOn})`;

const columns = {
	id: event.id,
	title: event.title,
	typeName: eventType.name,
	typeLabel: eventType.shortLabel,
	typeColor: eventType.color,
	startsOn: event.startsOn,
	startTime: event.startTime,
	endsOn: event.endsOn,
	endTime: event.endTime,
	location: event.location,
	organizer: event.organizer,
	description: event.description,
	extraInfo: event.extraInfo,
	websiteUrl: event.websiteUrl,
	rsvpEnabled: event.rsvpEnabled,
	publishedAt: event.publishedAt
};

type Row = {
	id: string;
	title: string;
	typeName: string;
	typeLabel: string;
	typeColor: string;
	startsOn: string;
	startTime: string | null;
	endsOn: string | null;
	endTime: string | null;
	location: string | null;
	organizer: string | null;
	description: string | null;
	extraInfo: string | null;
	websiteUrl: string | null;
	rsvpEnabled: boolean;
	publishedAt: Date | null;
};

function shape(r: Row) {
	return {
		id: r.id,
		title: r.title,
		typeName: r.typeName,
		typeLabel: r.typeLabel,
		typeColor: r.typeColor,
		startsOn: r.startsOn,
		startTime: r.startTime ? normalizeTime(r.startTime) : null,
		endsOn: r.endsOn,
		endTime: r.endTime ? normalizeTime(r.endTime) : null,
		location: r.location,
		organizer: r.organizer,
		description: r.description,
		extraInfo: r.extraInfo,
		websiteUrl: r.websiteUrl,
		rsvpEnabled: r.rsvpEnabled,
		draft: r.publishedAt === null
	};
}

export type VisibleEvent = ReturnType<typeof shape>;

/** Events that touch the date range (first to last day inclusive). */
export async function eventsInRange(
	db: Db,
	viewer: EventViewer,
	from: string,
	to: string
): Promise<VisibleEvent[]> {
	const rows = await db
		.select(columns)
		.from(event)
		.innerJoin(eventType, eq(eventType.id, event.eventTypeId))
		.where(and(lte(event.startsOn, to), sql`${lastDaySql} >= ${from}`, visibleCondition(viewer)))
		.orderBy(asc(event.startsOn), asc(event.startTime), asc(event.id));
	return rows.map(shape);
}

export type UpcomingEvent = VisibleEvent & { myRsvp: RsvpChoice | null };

/**
 * The next events that have not finished, soonest first (the dashboard panel), each with the viewer's own RSVP.
 * Finished means the last day is over, or on the last day the end time has passed (same rule as isFinished()).
 */
export async function upcomingEvents(
	db: Db,
	viewer: EventViewer,
	limit: number,
	now: ClubNow = clubNow()
): Promise<UpcomingEvent[]> {
	const rows = await db
		.select({
			...columns,
			mine: sql<
				string | null
			>`(select r.response from ${eventRsvp} r where r.event_id = ${event.id} and r.member_id = ${viewer.memberId})`
		})
		.from(event)
		.innerJoin(eventType, eq(eventType.id, event.eventTypeId))
		.where(
			and(
				sql`${lastDaySql} >= ${now.date}`,
				sql`not (${lastDaySql} = ${now.date} and ${event.endTime} is not null and ${event.endTime} <= ${now.time + ':00'}::time)`,
				visibleCondition(viewer)
			)
		)
		.orderBy(asc(event.startsOn), asc(event.startTime), asc(event.id))
		.limit(limit);
	return rows.map((r) => ({ ...shape(r), myRsvp: r.mine && isRsvpChoice(r.mine) ? r.mine : null }));
}

/** A single event, or null when it does not exist OR the viewer may not see it: the two cases look identical. */
export async function getVisibleEvent(
	db: Db,
	viewer: EventViewer,
	id: string
): Promise<VisibleEvent | null> {
	const [r] = await db
		.select(columns)
		.from(event)
		.innerJoin(eventType, eq(eventType.id, event.eventTypeId))
		.where(and(eq(event.id, id), visibleCondition(viewer)))
		.limit(1);
	return r ? shape(r) : null;
}

/** Types the viewer can see (the legend). Retired types are left out. */
export async function visibleTypes(db: Db, viewer: EventViewer) {
	const rows = await db
		.select({
			id: eventType.id,
			name: eventType.name,
			shortLabel: eventType.shortLabel,
			color: eventType.color
		})
		.from(eventType)
		.where(
			and(
				isNull(eventType.retiredAt),
				viewer.canManage
					? undefined
					: sql`(
						not exists (select 1 from ${eventTypeClassification} etc where etc.event_type_id = ${eventType.id})
						or exists (
							select 1 from ${eventTypeClassification} etc2
							join ${member} m on m.classification_id = etc2.classification_id
							where etc2.event_type_id = ${eventType.id} and m.id = ${viewer.memberId}
						)
					)`
			)
		)
		.orderBy(asc(eventType.sortOrder), asc(eventType.name));
	return rows;
}

// ============================================================ RSVP
export type RsvpView = {
	mine: RsvpChoice | null;
	going: string[];
	maybe: string[];
	/** Names only for Event Managers; members get a count. */
	notGoingNames: string[];
	notGoingCount: number;
};

export async function rsvpView(db: Db, viewer: EventViewer, eventId: string): Promise<RsvpView> {
	const rows = await db
		.select({
			response: eventRsvp.response,
			id: member.id,
			firstName: member.firstName,
			lastName: member.lastName,
			anonymizedAt: member.anonymizedAt
		})
		.from(eventRsvp)
		.innerJoin(member, eq(member.id, eventRsvp.memberId))
		.where(and(eq(eventRsvp.eventId, eventId), eq(member.status, 'active')))
		.orderBy(asc(member.lastName), asc(member.firstName));
	const who = { memberId: viewer.memberId, isAdmin: viewer.isAdmin };
	const names = (r: RsvpChoice) =>
		rows
			.filter((x) => x.response === r)
			.map((x) =>
				displayName(
					{ id: x.id, firstName: x.firstName, lastName: x.lastName, anonymizedAt: x.anonymizedAt },
					who
				)
			);
	const notGoing = names('not_going');
	const mine = rows.find((x) => x.id === viewer.memberId)?.response;
	return {
		mine: mine && isRsvpChoice(mine) ? mine : null,
		going: names('going'),
		maybe: names('maybe'),
		notGoingNames: viewer.canManage ? notGoing : [],
		notGoingCount: notGoing.length
	};
}

/** The signed-in member's own response only; the member id always comes from the session. `choice` null withdraws it. */
export async function setMyRsvp(
	db: Db,
	viewer: EventViewer,
	eventId: string,
	choice: RsvpChoice | null,
	now: ClubNow = clubNow()
): Promise<void> {
	const e = await getVisibleEvent(db, viewer, eventId);
	if (!e || e.draft) throw new DomainError('That event was not found.');
	if (!rsvpOpen(e, now))
		throw new DomainError(
			e.rsvpEnabled ? 'RSVP for this event has closed.' : 'This event does not take RSVPs.'
		);
	if (choice === null) {
		await db
			.delete(eventRsvp)
			.where(and(eq(eventRsvp.eventId, eventId), eq(eventRsvp.memberId, viewer.memberId)));
		return;
	}
	await db
		.insert(eventRsvp)
		.values({ eventId, memberId: viewer.memberId, response: choice })
		.onConflictDoUpdate({
			target: [eventRsvp.eventId, eventRsvp.memberId],
			set: { response: choice, updatedAt: new Date() }
		});
}

/** How many responses an event has (used only to label counts on the event page). */
export async function responseCount(db: Db, eventId: string): Promise<number> {
	const [r] = await db.select({ n: count() }).from(eventRsvp).where(eq(eventRsvp.eventId, eventId));
	return r?.n ?? 0;
}

/** Builds the viewer from the signed-in member. The permission sets come from the database on every request. */
export function eventViewer(a: {
	memberId: string;
	permissions: ReadonlySet<string>;
}): EventViewer {
	return {
		memberId: a.memberId,
		canManage: a.permissions.has('event.manage'),
		isAdmin: a.permissions.has('member.view_admin')
	};
}
