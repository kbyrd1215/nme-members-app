// THE ONLY way member-facing pages read races and entries (Phase 7b, REQ-RACE). The race list, the race page, the history
// pages, the dashboard panel and the profile count all come through here.
//
// Every member who holds the Races section (checked by the page) sees every race and every entry (REQ-RACE-014); there is
// no draft state. What this module owns is the display rule: names always go through displayName(), so an anonymized member
// stays anonymous, and deactivated members still appear under their name because history is kept.
// Photographs (7c) are read here too. Nothing outside this file, races/service.ts and races/photos.ts may query the race tables.
import {
	and,
	asc,
	count,
	desc,
	eq,
	gt,
	gte,
	ilike,
	inArray,
	isNotNull,
	lte,
	sql,
	type SQL
} from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { member, race, raceEntry, racePhoto, raceType } from '../db/identity-schema.js';
import { displayName } from '../members/display.js';
import { escapeLike } from '../profiles/directory-rules.js';
import { VIEW_LIFETIME_SECONDS } from '../profiles/photo-rules.js';
import { presignGet, storageConfigured } from '../storage/r2.js';
import { clubToday, formatDateLong } from '../../events/dates.js';
import { GALLERY_PAGE_SIZE } from '../../races/photos.js';
import { RACE_PAGE_SIZE, isInProgress } from '../../races/rules.js';
import { isUuid, similarRaces, type RaceLike } from './rules.js';

export type RaceViewer = { memberId: string; isAdmin: boolean; canManage: boolean };

/** Builds the viewer from the signed-in member. The permission sets come from the database on every request. */
export function raceViewer(a: { memberId: string; permissions: ReadonlySet<string> }): RaceViewer {
	return {
		memberId: a.memberId,
		isAdmin: a.permissions.has('member.view_admin'),
		canManage: a.permissions.has('race.manage')
	};
}

const who = (v: RaceViewer) => ({ memberId: v.memberId, isAdmin: v.isAdmin });

// Table names are written out in the sub-queries on purpose (the Phase 6 lesson): the outer "race" table is always in scope.
const entryCount = sql<number>`(select count(*) from race_entry e where e.race_id = race.id)::int`;
const photoCount = sql<number>`(select count(*) from race_photo p0 where p0.race_id = race.id)::int`;
const enteredBy = (memberId: string) =>
	sql<boolean>`exists (select 1 from race_entry e3 where e3.race_id = race.id and e3.member_id = ${memberId})`;

const listColumns = {
	id: race.id,
	name: race.name,
	typeName: raceType.name,
	typeLabel: raceType.shortLabel,
	typeColor: raceType.color,
	startsOn: race.startsOn,
	endsOn: race.endsOn,
	location: race.location
};

// ============================================================ the list
export type RaceView = 'upcoming' | 'completed';
export const parseView = (v: string | null | undefined): RaceView =>
	v === 'completed' ? 'completed' : 'upcoming';
export const parseYear = (v: string | null | undefined): string =>
	v && /^\d{4}$/.test(v) ? v : '';

export type RaceListFilters = {
	view: RaceView;
	q: string;
	typeId: string;
	memberId: string;
	year: string;
	distance: string;
	page: number;
};

export async function listRaces(
	db: Db,
	viewer: RaceViewer,
	f: RaceListFilters,
	today: string = clubToday()
) {
	const memberId = isUuid(f.memberId) ? f.memberId : '';
	const typeId = isUuid(f.typeId) ? f.typeId : '';
	const entryFilter: SQL[] = [];
	if (memberId) entryFilter.push(sql`e.member_id = ${memberId}`);
	if (f.distance) entryFilter.push(sql`lower(e.distance) = lower(${f.distance})`);
	const where = and(
		f.view === 'upcoming' ? gt(race.startsOn, today) : lte(race.startsOn, today),
		f.q ? ilike(race.name, `%${escapeLike(f.q)}%`) : undefined,
		typeId ? eq(race.raceTypeId, typeId) : undefined,
		f.view === 'completed' && f.year
			? and(gte(race.startsOn, `${f.year}-01-01`), lte(race.startsOn, `${f.year}-12-31`))
			: undefined,
		entryFilter.length
			? sql`exists (select 1 from race_entry e where e.race_id = race.id and ${sql.join(entryFilter, sql` and `)})`
			: undefined
	);
	const [[t], rows] = await Promise.all([
		db.select({ n: count() }).from(race).where(where),
		db
			.select({
				...listColumns,
				entries: entryCount,
				photos: photoCount,
				mine: enteredBy(viewer.memberId),
				theirDistance: sql<
					string | null
				>`(select e4.distance from race_entry e4 where e4.race_id = race.id and e4.member_id = ${memberId || null})`,
				theirFinish: sql<
					number | null
				>`(select e4.finish_seconds from race_entry e4 where e4.race_id = race.id and e4.member_id = ${memberId || null})`,
				theirResult: sql<
					string | null
				>`(select e4.result from race_entry e4 where e4.race_id = race.id and e4.member_id = ${memberId || null})`
			})
			.from(race)
			.innerJoin(raceType, eq(raceType.id, race.raceTypeId))
			.where(where)
			.orderBy(
				...(f.view === 'upcoming'
					? [asc(race.startsOn), asc(race.name), asc(race.id)]
					: [desc(race.startsOn), asc(race.name), asc(race.id)])
			)
			.limit(RACE_PAGE_SIZE)
			.offset((Math.max(1, f.page) - 1) * RACE_PAGE_SIZE)
	]);
	const total = t?.n ?? 0;
	const pages = Math.max(1, Math.ceil(total / RACE_PAGE_SIZE));
	return {
		rows: rows.map((r) => ({
			id: r.id,
			name: r.name,
			typeName: r.typeName,
			typeLabel: r.typeLabel,
			typeColor: r.typeColor,
			startsOn: r.startsOn,
			endsOn: r.endsOn,
			location: r.location,
			entries: Number(r.entries),
			photos: Number(r.photos),
			mine: Boolean(r.mine),
			inProgress: isInProgress(r, today),
			theirDistance: r.theirDistance,
			theirFinish: r.theirFinish === null ? null : Number(r.theirFinish),
			theirResult: r.theirResult
		})),
		total,
		page: Math.min(Math.max(1, f.page), pages),
		pages
	};
}

/** What the filter drop-downs offer: types in use (and active ones), years with completed races, members with entries, distances used. */
export async function filterOptions(db: Db, viewer: RaceViewer, today: string = clubToday()) {
	const [types, years, people, distances] = await Promise.all([
		db
			.select({
				id: raceType.id,
				name: raceType.name,
				retired: sql<boolean>`${raceType.retiredAt} is not null`,
				used: sql<boolean>`exists (select 1 from race r where r.race_type_id = race_type.id)`
			})
			.from(raceType)
			.orderBy(asc(raceType.sortOrder), asc(raceType.name)),
		db
			.selectDistinct({ y: sql<string>`to_char(${race.startsOn}, 'YYYY')` })
			.from(race)
			.where(lte(race.startsOn, today))
			.orderBy(desc(sql`to_char(${race.startsOn}, 'YYYY')`)),
		db
			.selectDistinct({
				id: member.id,
				firstName: member.firstName,
				lastName: member.lastName,
				anonymizedAt: member.anonymizedAt
			})
			.from(raceEntry)
			.innerJoin(member, eq(member.id, raceEntry.memberId))
			.orderBy(asc(member.lastName), asc(member.firstName), asc(member.id)),
		db
			.selectDistinctOn([sql`lower(${raceEntry.distance})`], { distance: raceEntry.distance })
			.from(raceEntry)
			.where(isNotNull(raceEntry.distance))
			.orderBy(sql`lower(${raceEntry.distance})`)
			.limit(200)
	]);
	return {
		types: types
			.filter((t) => !t.retired || t.used)
			.map((t) => ({ id: t.id, name: t.retired ? `${t.name} (retired)` : t.name })),
		years: years.map((r) => r.y),
		members: people.map((p) => ({ id: p.id, name: displayName(p, who(viewer)) })),
		distances: distances.map((d) => d.distance).filter((d): d is string => typeof d === 'string')
	};
}

// ============================================================ one race
export type RaceEntryView = {
	memberId: string;
	name: string;
	distance: string | null;
	finishSeconds: number | null;
	result: string | null;
	comments: string | null;
	/** The manager who added or last changed this entry for the member, or null. */
	addedByName: string | null;
	mine: boolean;
};

export async function getRace(db: Db, viewer: RaceViewer, id: string) {
	if (!isUuid(id)) return null;
	const [r] = await db
		.select({
			...listColumns,
			typeId: race.raceTypeId,
			typeRetired: sql<boolean>`${raceType.retiredAt} is not null`,
			websiteUrl: race.websiteUrl,
			createdBy: race.createdBy
		})
		.from(race)
		.innerJoin(raceType, eq(raceType.id, race.raceTypeId))
		.where(eq(race.id, id))
		.limit(1);
	if (!r) return null;
	const entryRows = await db
		.select({
			memberId: raceEntry.memberId,
			firstName: member.firstName,
			lastName: member.lastName,
			anonymizedAt: member.anonymizedAt,
			distance: raceEntry.distance,
			finishSeconds: raceEntry.finishSeconds,
			result: raceEntry.result,
			comments: raceEntry.comments,
			addedBy: raceEntry.addedBy
		})
		.from(raceEntry)
		.innerJoin(member, eq(member.id, raceEntry.memberId))
		.where(eq(raceEntry.raceId, id))
		.orderBy(
			sql`${raceEntry.finishSeconds} asc nulls last`,
			asc(member.lastName),
			asc(member.firstName),
			asc(raceEntry.id)
		);
	const nameIds = [
		...new Set([
			r.createdBy,
			...entryRows.map((e) => e.addedBy).filter((x): x is string => typeof x === 'string')
		])
	];
	const people = nameIds.length
		? await db
				.select({
					id: member.id,
					firstName: member.firstName,
					lastName: member.lastName,
					anonymizedAt: member.anonymizedAt
				})
				.from(member)
				.where(inArray(member.id, nameIds))
		: [];
	const nameOf = (mid: string) => {
		const p = people.find((x) => x.id === mid);
		return p ? displayName(p, who(viewer)) : '';
	};
	const entries: RaceEntryView[] = entryRows.map((e) => ({
		memberId: e.memberId,
		name: displayName(
			{
				id: e.memberId,
				firstName: e.firstName,
				lastName: e.lastName,
				anonymizedAt: e.anonymizedAt
			},
			who(viewer)
		),
		distance: e.distance,
		finishSeconds: e.finishSeconds,
		result: e.result,
		comments: e.comments,
		addedByName: e.addedBy ? nameOf(e.addedBy) : null,
		mine: e.memberId === viewer.memberId
	}));
	return {
		race: { ...r, createdByName: nameOf(r.createdBy), typeRetired: Boolean(r.typeRetired) },
		entries,
		mine: entries.find((e) => e.mine) ?? null
	};
}

// ============================================================ dashboard, profile, suggestions, pickers
/** The next races that have not started (first day after today), soonest first, each with whether the viewer has an entry. */
export async function upcomingRaces(
	db: Db,
	viewer: RaceViewer,
	limit: number,
	today: string = clubToday()
) {
	const rows = await db
		.select({ ...listColumns, mine: enteredBy(viewer.memberId) })
		.from(race)
		.innerJoin(raceType, eq(raceType.id, race.raceTypeId))
		.where(gt(race.startsOn, today))
		.orderBy(asc(race.startsOn), asc(race.name), asc(race.id))
		.limit(limit);
	return rows.map((r) => ({ ...r, mine: Boolean(r.mine) }));
}

/** Completed races (first day today or earlier) that the member has an entry in: the number on their profile. */
export async function completedCountFor(
	db: Db,
	memberId: string,
	today: string = clubToday()
): Promise<number> {
	const [r] = await db
		.select({ n: count() })
		.from(raceEntry)
		.innerJoin(race, eq(race.id, raceEntry.raceId))
		.where(and(eq(raceEntry.memberId, memberId), lte(race.startsOn, today)));
	return r?.n ?? 0;
}

/** Existing races that look like the one being added (same year and a similar name, or overlapping dates). */
export async function suggestSimilar(db: Db, candidate: RaceLike) {
	const year = candidate.startsOn.slice(0, 4);
	if (!/^\d{4}$/.test(year)) return [];
	const rows = await db
		.select({ ...listColumns })
		.from(race)
		.innerJoin(raceType, eq(raceType.id, race.raceTypeId))
		.where(and(gte(race.startsOn, `${year}-01-01`), lte(race.startsOn, `${year}-12-31`)))
		.orderBy(asc(race.startsOn))
		.limit(500);
	return similarRaces(candidate, rows);
}

/** Members a manager may add to a race: anyone who has activated an account (active or deactivated), minus those already entered. */
export async function memberPicker(db: Db, viewer: RaceViewer, excludeIds: readonly string[]) {
	const rows = await db
		.select({
			id: member.id,
			firstName: member.firstName,
			lastName: member.lastName,
			anonymizedAt: member.anonymizedAt,
			status: member.status
		})
		.from(member)
		.where(isNotNull(member.activatedAt))
		.orderBy(asc(member.lastName), asc(member.firstName), asc(member.id));
	return rows
		.filter((m) => !excludeIds.includes(m.id))
		.map((m) => ({
			id: m.id,
			name: displayName(m, who(viewer)) + (m.status === 'active' ? '' : ' (deactivated)')
		}));
}

// ============================================================ photographs (Phase 7c)
async function signed(key: string): Promise<string | null> {
	if (!storageConfigured()) return null;
	try {
		return await presignGet(key, VIEW_LIFETIME_SECONDS);
	} catch {
		return null;
	}
}

/** The day a picture was added, in club (Central) time, written out. */
const centralDay = (d: Date): string =>
	formatDateLong(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(d));

export type PhotoThumb = {
	id: string;
	thumbUrl: string | null;
	byName: string;
	on: string;
	mine: boolean;
};

/** One page of the race's album, newest first, with signed thumbnail addresses (one hour, local arithmetic, no request to storage). */
export async function listPhotos(db: Db, viewer: RaceViewer, raceId: string, page: number) {
	if (!isUuid(raceId))
		return { total: 0, pages: 1, page: 1, mineCount: 0, items: [] as PhotoThumb[] };
	const [[t], [mine]] = await Promise.all([
		db.select({ n: count() }).from(racePhoto).where(eq(racePhoto.raceId, raceId)),
		db
			.select({ n: count() })
			.from(racePhoto)
			.where(and(eq(racePhoto.raceId, raceId), eq(racePhoto.memberId, viewer.memberId)))
	]);
	const total = t?.n ?? 0;
	const pages = Math.max(1, Math.ceil(total / GALLERY_PAGE_SIZE));
	const p = Math.min(Math.max(1, page), pages);
	const rows = await db
		.select({
			id: racePhoto.id,
			memberId: racePhoto.memberId,
			thumbKey: racePhoto.thumbKey,
			createdAt: racePhoto.createdAt,
			firstName: member.firstName,
			lastName: member.lastName,
			anonymizedAt: member.anonymizedAt
		})
		.from(racePhoto)
		.innerJoin(member, eq(member.id, racePhoto.memberId))
		.where(eq(racePhoto.raceId, raceId))
		.orderBy(desc(racePhoto.createdAt), desc(racePhoto.id))
		.limit(GALLERY_PAGE_SIZE)
		.offset((p - 1) * GALLERY_PAGE_SIZE);
	const items: PhotoThumb[] = await Promise.all(
		rows.map(async (r) => ({
			id: r.id,
			thumbUrl: await signed(r.thumbKey),
			byName: displayName(
				{
					id: r.memberId,
					firstName: r.firstName,
					lastName: r.lastName,
					anonymizedAt: r.anonymizedAt
				},
				who(viewer)
			),
			on: centralDay(r.createdAt),
			mine: r.memberId === viewer.memberId
		}))
	);
	return { total, pages, page: p, mineCount: mine?.n ?? 0, items };
}

/** One photograph with its neighbours in the album. Previous is the newer picture, Next the older one. */
export async function getPhoto(db: Db, viewer: RaceViewer, raceId: string, photoId: string) {
	if (!isUuid(raceId) || !isUuid(photoId)) return null;
	const ids = await db
		.select({ id: racePhoto.id })
		.from(racePhoto)
		.where(eq(racePhoto.raceId, raceId))
		.orderBy(desc(racePhoto.createdAt), desc(racePhoto.id));
	const at = ids.findIndex((x) => x.id === photoId);
	if (at < 0) return null;
	const [p] = await db
		.select({
			id: racePhoto.id,
			memberId: racePhoto.memberId,
			viewKey: racePhoto.viewKey,
			createdAt: racePhoto.createdAt,
			firstName: member.firstName,
			lastName: member.lastName,
			anonymizedAt: member.anonymizedAt
		})
		.from(racePhoto)
		.innerJoin(member, eq(member.id, racePhoto.memberId))
		.where(and(eq(racePhoto.id, photoId), eq(racePhoto.raceId, raceId)))
		.limit(1);
	if (!p) return null;
	return {
		id: p.id,
		url: await signed(p.viewKey),
		byName: displayName(
			{
				id: p.memberId,
				firstName: p.firstName,
				lastName: p.lastName,
				anonymizedAt: p.anonymizedAt
			},
			who(viewer)
		),
		on: centralDay(p.createdAt),
		mine: p.memberId === viewer.memberId,
		position: at + 1,
		total: ids.length,
		previousId: at > 0 ? (ids[at - 1]?.id ?? null) : null,
		nextId: at < ids.length - 1 ? (ids[at + 1]?.id ?? null) : null
	};
}
