// Events and event types: administration side (Phase 5a). Callers have already checked the permission.
import {
	and,
	asc,
	count,
	desc,
	eq,
	ilike,
	inArray,
	isNotNull,
	isNull,
	lte,
	max,
	ne,
	or,
	sql
} from 'drizzle-orm';
import type { Db } from '../db/client.js';
import {
	classification,
	event,
	eventRsvp,
	eventType,
	eventTypeClassification,
	member
} from '../db/identity-schema.js';
import { writeAudit } from '../audit.js';
import { DomainError } from '../members/errors.js';
import { displayName, type Viewer } from '../members/display.js';
import { escapeLike } from '../profiles/directory-rules.js';
import { addDays, daysBetween, normalizeTime } from '../../events/dates.js';
import {
	EVENT_PAGE_SIZE,
	type EventStatusFilter,
	type EventWhen,
	type ValidEvent,
	type ValidEventType
} from './rules.js';

export type EventActor = { memberId: string; ip: string | null };

/** The database returns times as "HH:MM:SS"; forms and screens use "HH:MM". */
const hhmm = (t: string | null): string | null => (t ? normalizeTime(t) : null);

// ============================================================ event types
export async function listEventTypes(db: Db) {
	const [types, restrictions, counts] = await Promise.all([
		db.select().from(eventType).orderBy(asc(eventType.sortOrder), asc(eventType.name)),
		db
			.select({
				typeId: eventTypeClassification.eventTypeId,
				classificationId: eventTypeClassification.classificationId,
				name: classification.name
			})
			.from(eventTypeClassification)
			.innerJoin(classification, eq(classification.id, eventTypeClassification.classificationId)),
		db.select({ typeId: event.eventTypeId, n: count() }).from(event).groupBy(event.eventTypeId)
	]);
	return types.map((t) => ({
		id: t.id,
		name: t.name,
		shortLabel: t.shortLabel,
		color: t.color,
		sortOrder: t.sortOrder,
		retired: t.retiredAt !== null,
		allowedClassificationIds: restrictions
			.filter((r) => r.typeId === t.id)
			.map((r) => r.classificationId),
		allowedNames: restrictions.filter((r) => r.typeId === t.id).map((r) => r.name),
		events: counts.find((c) => c.typeId === t.id)?.n ?? 0
	}));
}

export async function getEventType(db: Db, id: string) {
	return (await listEventTypes(db)).find((t) => t.id === id) ?? null;
}

export async function listClassificationOptions(db: Db) {
	return db
		.select({ id: classification.id, name: classification.name })
		.from(classification)
		.where(isNull(classification.retiredAt))
		.orderBy(asc(classification.sortOrder), asc(classification.name));
}

/** Active types for the event form, plus the event's current type even if it has since been retired. */
export async function listTypeOptions(db: Db, alsoId?: string | null) {
	const rows = await db
		.select({
			id: eventType.id,
			name: eventType.name,
			shortLabel: eventType.shortLabel,
			retiredAt: eventType.retiredAt
		})
		.from(eventType)
		.where(
			alsoId
				? or(isNull(eventType.retiredAt), eq(eventType.id, alsoId))
				: isNull(eventType.retiredAt)
		)
		.orderBy(asc(eventType.sortOrder), asc(eventType.name));
	return rows.map((r) => ({
		id: r.id,
		name: r.retiredAt ? `${r.name} (retired)` : r.name,
		shortLabel: r.shortLabel
	}));
}

/** How many published events of this type exist; changing who may see the type affects these. */
export async function countPublishedOfType(db: Db, typeId: string): Promise<number> {
	const [r] = await db
		.select({ n: count() })
		.from(event)
		.where(and(eq(event.eventTypeId, typeId), isNotNull(event.publishedAt)));
	return r?.n ?? 0;
}

async function assertTypeUnique(
	db: Pick<Db, 'select'>,
	v: { name: string; shortLabel: string },
	exceptId: string | null
) {
	const sameName = await db
		.select({ id: eventType.id })
		.from(eventType)
		.where(
			and(
				sql`lower(${eventType.name}) = lower(${v.name})`,
				exceptId ? ne(eventType.id, exceptId) : undefined
			)
		)
		.limit(1);
	if (sameName.length) throw new DomainError('Another event type already has that name.');
	const sameLabel = await db
		.select({ id: eventType.id })
		.from(eventType)
		.where(
			and(eq(eventType.shortLabel, v.shortLabel), exceptId ? ne(eventType.id, exceptId) : undefined)
		)
		.limit(1);
	if (sameLabel.length) throw new DomainError('Another event type already uses that short label.');
}

export async function createEventType(
	db: Db,
	actor: EventActor,
	v: Pick<ValidEventType, 'name' | 'shortLabel' | 'color' | 'sortOrder'>
) {
	return db.transaction(async (tx) => {
		await assertTypeUnique(tx, v, null);
		const [{ top }] = await tx.select({ top: max(eventType.sortOrder) }).from(eventType);
		const [t] = await tx
			.insert(eventType)
			.values({
				key: `custom_${crypto.randomUUID().slice(0, 8)}`,
				name: v.name,
				shortLabel: v.shortLabel,
				color: v.color,
				sortOrder: v.sortOrder > 0 ? v.sortOrder : (top ?? 0) + 10
			})
			.returning({ id: eventType.id });
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'event_type.created',
				targetType: 'event_type',
				targetId: t.id,
				ipAddress: actor.ip
			},
			tx
		);
		return t.id;
	});
}

export async function editEventType(db: Db, actor: EventActor, id: string, v: ValidEventType) {
	await db.transaction(async (tx) => {
		const [cur] = await tx.select().from(eventType).where(eq(eventType.id, id)).limit(1);
		if (!cur) throw new DomainError('That event type was not found.');
		await assertTypeUnique(tx, v, id);
		if (v.classificationIds.length) {
			const found = await tx
				.select({ id: classification.id })
				.from(classification)
				.where(
					and(inArray(classification.id, v.classificationIds), isNull(classification.retiredAt))
				);
			if (found.length !== v.classificationIds.length)
				throw new DomainError('Choose classifications from the list shown.');
		}
		const before = (
			await tx
				.select({ c: eventTypeClassification.classificationId })
				.from(eventTypeClassification)
				.where(eq(eventTypeClassification.eventTypeId, id))
		)
			.map((r) => r.c)
			.sort();
		const after = [...v.classificationIds].sort();
		const fields: string[] = [];
		if (cur.name !== v.name) fields.push('name');
		if (cur.shortLabel !== v.shortLabel) fields.push('short label');
		if (cur.color !== v.color) fields.push('colour');
		if (cur.sortOrder !== v.sortOrder) fields.push('order');
		if (before.join() !== after.join()) fields.push('visibility');
		if (fields.length === 0) return;
		await tx
			.update(eventType)
			.set({ name: v.name, shortLabel: v.shortLabel, color: v.color, sortOrder: v.sortOrder })
			.where(eq(eventType.id, id));
		if (fields.includes('visibility')) {
			await tx.delete(eventTypeClassification).where(eq(eventTypeClassification.eventTypeId, id));
			if (v.classificationIds.length)
				await tx
					.insert(eventTypeClassification)
					.values(
						v.classificationIds.map((classificationId) => ({ eventTypeId: id, classificationId }))
					);
		}
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'event_type.edited',
				targetType: 'event_type',
				targetId: id,
				detail: { fields },
				ipAddress: actor.ip
			},
			tx
		);
	});
}

export async function setEventTypeRetired(db: Db, actor: EventActor, id: string, retired: boolean) {
	await db.transaction(async (tx) => {
		const updated = await tx
			.update(eventType)
			.set({ retiredAt: retired ? new Date() : null })
			.where(eq(eventType.id, id))
			.returning({ id: eventType.id });
		if (updated.length === 0) throw new DomainError('That event type was not found.');
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: retired ? 'event_type.retired' : 'event_type.restored',
				targetType: 'event_type',
				targetId: id,
				ipAddress: actor.ip
			},
			tx
		);
	});
}

// ============================================================ events
const eventColumns = {
	id: event.id,
	title: event.title,
	eventTypeId: event.eventTypeId,
	typeName: eventType.name,
	typeLabel: eventType.shortLabel,
	typeColor: eventType.color,
	typeRetired: eventType.retiredAt,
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
	publishedAt: event.publishedAt,
	responses: sql<number>`(select count(*) from ${eventRsvp} r where r.event_id = ${event.id})::int`
};

type EventRow = {
	id: string;
	title: string;
	eventTypeId: string;
	typeName: string;
	typeLabel: string;
	typeColor: string;
	typeRetired: Date | null;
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
	responses: number;
};

function shape(r: EventRow) {
	return {
		id: r.id,
		title: r.title,
		eventTypeId: r.eventTypeId,
		typeName: r.typeName,
		typeLabel: r.typeLabel,
		typeColor: r.typeColor,
		startsOn: r.startsOn,
		startTime: hhmm(r.startTime),
		endsOn: r.endsOn,
		endTime: hhmm(r.endTime),
		location: r.location,
		organizer: r.organizer,
		description: r.description,
		extraInfo: r.extraInfo,
		websiteUrl: r.websiteUrl,
		rsvpEnabled: r.rsvpEnabled,
		published: r.publishedAt !== null,
		responses: r.responses
	};
}

export type AdminEvent = ReturnType<typeof shape>;

export type EventFilters = {
	q: string;
	typeId: string;
	from: string;
	to: string;
	status: EventStatusFilter;
	when: EventWhen;
	today: string;
	page: number;
};

export async function listEventsAdmin(db: Db, f: EventFilters) {
	const last = sql`coalesce(${event.endsOn}, ${event.startsOn})`;
	const conditions = [
		f.q.trim() ? ilike(event.title, `%${escapeLike(f.q.trim())}%`) : undefined,
		f.typeId ? eq(event.eventTypeId, f.typeId) : undefined,
		f.from ? sql`${last} >= ${f.from}` : undefined,
		f.to ? lte(event.startsOn, f.to) : undefined,
		f.status === 'draft'
			? isNull(event.publishedAt)
			: f.status === 'published'
				? isNotNull(event.publishedAt)
				: undefined,
		f.when === 'upcoming' ? sql`${event.startsOn} > ${f.today}` : undefined,
		f.when === 'current'
			? and(lte(event.startsOn, f.today), sql`${last} >= ${f.today}`)
			: undefined,
		f.when === 'past' ? sql`${last} < ${f.today}` : undefined
	];
	const where = and(...conditions);
	const [{ total }] = await db.select({ total: count() }).from(event).where(where);
	const pages = Math.max(1, Math.ceil(total / EVENT_PAGE_SIZE));
	const page = Math.min(f.page, pages);
	const rows = await db
		.select(eventColumns)
		.from(event)
		.innerJoin(eventType, eq(eventType.id, event.eventTypeId))
		.where(where)
		.orderBy(
			...(f.when === 'upcoming' || f.when === 'current'
				? [asc(event.startsOn), asc(event.startTime)]
				: [desc(event.startsOn), desc(event.startTime)])
		)
		.limit(EVENT_PAGE_SIZE)
		.offset((page - 1) * EVENT_PAGE_SIZE);
	return { rows: rows.map(shape), total, page, pages };
}

export async function getEventAdmin(db: Db, id: string) {
	const [r] = await db
		.select(eventColumns)
		.from(event)
		.innerJoin(eventType, eq(eventType.id, event.eventTypeId))
		.where(eq(event.id, id))
		.limit(1);
	return r ? shape(r) : null;
}

async function assertTypeUsable(
	db: Pick<Db, 'select'>,
	typeId: string,
	currentTypeId: string | null
) {
	const [t] = await db
		.select({ id: eventType.id, retiredAt: eventType.retiredAt })
		.from(eventType)
		.where(eq(eventType.id, typeId))
		.limit(1);
	if (!t) throw new DomainError('Choose an event type.');
	// An event may keep a type that has since been retired, but cannot be given one.
	if (t.retiredAt && typeId !== currentTypeId)
		throw new DomainError('That event type has been retired. Choose another.');
}

export async function createEvent(db: Db, actor: EventActor, v: ValidEvent) {
	return db.transaction(async (tx) => {
		await assertTypeUsable(tx, v.eventTypeId, null);
		const [e] = await tx
			.insert(event)
			.values({ ...v, createdBy: actor.memberId })
			.returning({ id: event.id });
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'event.created',
				targetType: 'event',
				targetId: e.id,
				ipAddress: actor.ip
			},
			tx
		);
		return e.id;
	});
}

export async function updateEvent(db: Db, actor: EventActor, id: string, v: ValidEvent) {
	await db.transaction(async (tx) => {
		const [cur] = await tx.select().from(event).where(eq(event.id, id)).limit(1);
		if (!cur) throw new DomainError('That event was not found.');
		await assertTypeUsable(tx, v.eventTypeId, cur.eventTypeId);
		const fields: string[] = [];
		const differs = (label: string, a: unknown, b: unknown) => {
			if (a !== b) fields.push(label);
		};
		differs('title', cur.title, v.title);
		differs('type', cur.eventTypeId, v.eventTypeId);
		differs('date', cur.startsOn, v.startsOn);
		differs('end date', cur.endsOn, v.endsOn);
		differs('start time', hhmm(cur.startTime), v.startTime);
		differs('end time', hhmm(cur.endTime), v.endTime);
		differs('location', cur.location, v.location);
		differs('organizer', cur.organizer, v.organizer);
		differs('description', cur.description, v.description);
		differs('additional information', cur.extraInfo, v.extraInfo);
		differs('website', cur.websiteUrl, v.websiteUrl);
		differs('RSVP setting', cur.rsvpEnabled, v.rsvpEnabled);
		if (fields.length === 0) return;
		await tx
			.update(event)
			.set({ ...v, updatedAt: new Date() })
			.where(eq(event.id, id));
		// Field names only, never the text.
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'event.edited',
				targetType: 'event',
				targetId: id,
				detail: { fields },
				ipAddress: actor.ip
			},
			tx
		);
	});
}

export async function setEventPublished(db: Db, actor: EventActor, id: string, published: boolean) {
	await db.transaction(async (tx) => {
		const updated = await tx
			.update(event)
			.set({ publishedAt: published ? new Date() : null, updatedAt: new Date() })
			.where(
				and(eq(event.id, id), published ? isNull(event.publishedAt) : isNotNull(event.publishedAt))
			)
			.returning({ id: event.id });
		if (updated.length === 0) {
			const [exists] = await tx
				.select({ id: event.id })
				.from(event)
				.where(eq(event.id, id))
				.limit(1);
			if (!exists) throw new DomainError('That event was not found.');
			return; // already in the requested state
		}
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: published ? 'event.published' : 'event.unpublished',
				targetType: 'event',
				targetId: id,
				ipAddress: actor.ip
			},
			tx
		);
	});
}

/** Permanent. The route must hold event.delete. RSVPs go with the event; the audit row says how many. */
export async function deleteEvent(db: Db, actor: EventActor, id: string) {
	await db.transaction(async (tx) => {
		const [r] = await tx.select({ n: count() }).from(eventRsvp).where(eq(eventRsvp.eventId, id));
		const deleted = await tx.delete(event).where(eq(event.id, id)).returning({ id: event.id });
		if (deleted.length === 0) throw new DomainError('That event was not found.');
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'event.deleted',
				targetType: 'event',
				targetId: id,
				detail: { rsvps: r?.n ?? 0 },
				ipAddress: actor.ip
			},
			tx
		);
	});
}

/** A new draft with the same details on another date (a multi-day event keeps its length). No RSVPs are copied. */
export async function duplicateEvent(db: Db, actor: EventActor, id: string, newDate: string) {
	return db.transaction(async (tx) => {
		const [cur] = await tx.select().from(event).where(eq(event.id, id)).limit(1);
		if (!cur) throw new DomainError('That event was not found.');
		await assertTypeUsable(tx, cur.eventTypeId, cur.eventTypeId);
		const endsOn = cur.endsOn ? addDays(newDate, daysBetween(cur.startsOn, cur.endsOn)) : null;
		const [e] = await tx
			.insert(event)
			.values({
				title: cur.title,
				eventTypeId: cur.eventTypeId,
				startsOn: newDate,
				startTime: cur.startTime,
				endsOn,
				endTime: cur.endTime,
				location: cur.location,
				organizer: cur.organizer,
				description: cur.description,
				extraInfo: cur.extraInfo,
				websiteUrl: cur.websiteUrl,
				rsvpEnabled: cur.rsvpEnabled,
				createdBy: actor.memberId
			})
			.returning({ id: event.id });
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'event.created',
				targetType: 'event',
				targetId: e.id,
				detail: { duplicatedFrom: id },
				ipAddress: actor.ip
			},
			tx
		);
		return e.id;
	});
}

/** Every response with names, for Event Managers (5b adds the member-facing view with its own limits). */
export async function listRsvpsForManager(db: Db, viewer: Viewer, eventId: string) {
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
	const names = (r: 'going' | 'maybe' | 'not_going') =>
		rows
			.filter((x) => x.response === r)
			.map((x) =>
				displayName(
					{ id: x.id, firstName: x.firstName, lastName: x.lastName, anonymizedAt: x.anonymizedAt },
					viewer
				)
			);
	return { going: names('going'), maybe: names('maybe'), notGoing: names('not_going') };
}
