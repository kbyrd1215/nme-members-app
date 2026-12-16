// Race types (Phase 7a) and races and entries (Phase 7b): the write side. Reads for members live in visible.ts.
// Callers have already checked the section or permission; the rules about WHOSE race or entry it is are checked here.
import { and, asc, count, eq, isNotNull, isNull, max, ne, or, sql } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { member, race, raceEntry, racePhoto, raceType } from '../db/identity-schema.js';
import { writeAudit } from '../audit.js';
import { DomainError } from '../members/errors.js';
import { deleteObject } from '../storage/r2.js';
import { clubToday } from '../../events/dates.js';
import {
	canDeleteRace,
	canEditRace,
	validateEntry,
	type EntryInput,
	type ValidRace,
	type ValidRaceType
} from './rules.js';
import { hasStarted } from '../../races/rules.js';

/** The actor may not do this (a hand-built request); pages turn it into a 403. */
export class RaceForbidden extends Error {
	constructor(message = 'You cannot do that.') {
		super(message);
		this.name = 'RaceForbidden';
	}
}

export type RaceActor = { memberId: string; ip: string | null };
export type RaceActorWithRights = RaceActor & { canManage: boolean };

export async function listRaceTypes(db: Db) {
	const [types, counts] = await Promise.all([
		db.select().from(raceType).orderBy(asc(raceType.sortOrder), asc(raceType.name)),
		db.select({ typeId: race.raceTypeId, n: count() }).from(race).groupBy(race.raceTypeId)
	]);
	return types.map((t) => ({
		id: t.id,
		name: t.name,
		shortLabel: t.shortLabel,
		color: t.color,
		sortOrder: t.sortOrder,
		retired: t.retiredAt !== null,
		races: counts.find((c) => c.typeId === t.id)?.n ?? 0
	}));
}

export async function getRaceType(db: Db, id: string) {
	return (await listRaceTypes(db)).find((t) => t.id === id) ?? null;
}

async function assertUnique(
	db: Pick<Db, 'select'>,
	v: { name: string; shortLabel: string },
	exceptId: string | null
) {
	const sameName = await db
		.select({ id: raceType.id })
		.from(raceType)
		.where(
			and(
				sql`lower(${raceType.name}) = lower(${v.name})`,
				exceptId ? ne(raceType.id, exceptId) : undefined
			)
		)
		.limit(1);
	if (sameName.length) throw new DomainError('Another race type already has that name.');
	const sameLabel = await db
		.select({ id: raceType.id })
		.from(raceType)
		.where(
			and(eq(raceType.shortLabel, v.shortLabel), exceptId ? ne(raceType.id, exceptId) : undefined)
		)
		.limit(1);
	if (sameLabel.length) throw new DomainError('Another race type already uses that short label.');
}

export async function createRaceType(db: Db, actor: RaceActor, v: ValidRaceType) {
	return db.transaction(async (tx) => {
		await assertUnique(tx, v, null);
		const [{ top }] = await tx.select({ top: max(raceType.sortOrder) }).from(raceType);
		const [t] = await tx
			.insert(raceType)
			.values({
				key: `custom_${crypto.randomUUID().slice(0, 8)}`,
				name: v.name,
				shortLabel: v.shortLabel,
				color: v.color,
				sortOrder: v.sortOrder > 0 ? v.sortOrder : (top ?? 0) + 10
			})
			.returning({ id: raceType.id });
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'race_type.created',
				targetType: 'race_type',
				targetId: t.id,
				ipAddress: actor.ip
			},
			tx
		);
		return t.id;
	});
}

export async function editRaceType(db: Db, actor: RaceActor, id: string, v: ValidRaceType) {
	await db.transaction(async (tx) => {
		const [cur] = await tx.select().from(raceType).where(eq(raceType.id, id)).limit(1);
		if (!cur) throw new DomainError('That race type was not found.');
		await assertUnique(tx, v, id);
		const fields: string[] = [];
		if (cur.name !== v.name) fields.push('name');
		if (cur.shortLabel !== v.shortLabel) fields.push('short label');
		if (cur.color !== v.color) fields.push('colour');
		if (cur.sortOrder !== v.sortOrder) fields.push('order');
		if (fields.length === 0) return;
		await tx
			.update(raceType)
			.set({ name: v.name, shortLabel: v.shortLabel, color: v.color, sortOrder: v.sortOrder })
			.where(eq(raceType.id, id));
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'race_type.edited',
				targetType: 'race_type',
				targetId: id,
				detail: { fields },
				ipAddress: actor.ip
			},
			tx
		);
	});
}

export async function setRaceTypeRetired(db: Db, actor: RaceActor, id: string, retired: boolean) {
	await db.transaction(async (tx) => {
		const updated = await tx
			.update(raceType)
			.set({ retiredAt: retired ? new Date() : null })
			.where(eq(raceType.id, id))
			.returning({ id: raceType.id });
		if (updated.length === 0) throw new DomainError('That race type was not found.');
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: retired ? 'race_type.retired' : 'race_type.restored',
				targetType: 'race_type',
				targetId: id,
				ipAddress: actor.ip
			},
			tx
		);
	});
}

/** Active types for the race form, plus the race's current type even if it has since been retired. */
export async function listRaceTypeOptions(db: Db, alsoId?: string | null) {
	const rows = await db
		.select({
			id: raceType.id,
			name: raceType.name,
			shortLabel: raceType.shortLabel,
			retiredAt: raceType.retiredAt
		})
		.from(raceType)
		.where(
			alsoId ? or(isNull(raceType.retiredAt), eq(raceType.id, alsoId)) : isNull(raceType.retiredAt)
		)
		.orderBy(asc(raceType.sortOrder), asc(raceType.name));
	return rows.map((r) => ({
		id: r.id,
		name: r.retiredAt ? `${r.name} (retired)` : r.name,
		shortLabel: r.shortLabel
	}));
}

async function assertTypeChoosable(
	db: Pick<Db, 'select'>,
	typeId: string,
	currentTypeId: string | null
) {
	const [t] = await db
		.select({ id: raceType.id, retiredAt: raceType.retiredAt })
		.from(raceType)
		.where(eq(raceType.id, typeId))
		.limit(1);
	if (!t) throw new DomainError('Choose a race type from the list.');
	if (t.retiredAt && typeId !== currentTypeId)
		throw new DomainError('That race type has been retired. Choose another.');
}

// ============================================================ races
export async function createRace(db: Db, actor: RaceActor, v: ValidRace): Promise<string> {
	return db.transaction(async (tx) => {
		await assertTypeChoosable(tx, v.raceTypeId, null);
		const [r] = await tx
			.insert(race)
			.values({
				name: v.name,
				raceTypeId: v.raceTypeId,
				startsOn: v.startsOn,
				endsOn: v.endsOn,
				location: v.location,
				websiteUrl: v.websiteUrl,
				createdBy: actor.memberId
			})
			.returning({ id: race.id });
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'race.created',
				targetType: 'race',
				targetId: r.id,
				ipAddress: actor.ip
			},
			tx
		);
		return r.id;
	});
}

/** The creator or a manager may change the race details. Every change is audited with the names of the fields. */
export async function editRace(
	db: Db,
	actor: RaceActorWithRights,
	id: string,
	v: ValidRace
): Promise<void> {
	await db.transaction(async (tx) => {
		const [cur] = await tx.select().from(race).where(eq(race.id, id)).limit(1);
		if (!cur) throw new DomainError('That race was not found.');
		if (!canEditRace(actor, cur)) throw new RaceForbidden();
		await assertTypeChoosable(tx, v.raceTypeId, cur.raceTypeId);
		const fields: string[] = [];
		if (cur.name !== v.name) fields.push('name');
		if (cur.raceTypeId !== v.raceTypeId) fields.push('type');
		if (cur.startsOn !== v.startsOn) fields.push('first day');
		if (cur.endsOn !== v.endsOn) fields.push('last day');
		if (cur.location !== v.location) fields.push('location');
		if (cur.websiteUrl !== v.websiteUrl) fields.push('website');
		if (fields.length === 0) return;
		await tx
			.update(race)
			.set({
				name: v.name,
				raceTypeId: v.raceTypeId,
				startsOn: v.startsOn,
				endsOn: v.endsOn,
				location: v.location,
				websiteUrl: v.websiteUrl,
				updatedAt: new Date()
			})
			.where(eq(race.id, id));
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'race.edited',
				targetType: 'race',
				targetId: id,
				detail: { fields },
				ipAddress: actor.ip
			},
			tx
		);
	});
}

/** What a delete would remove (shown on the confirmation). */
export async function deletionFacts(db: Pick<Db, 'select'>, raceId: string, creatorId: string) {
	const [r] = await db
		.select({
			entries: sql<number>`count(*)::int`,
			others: sql<number>`count(*) filter (where ${raceEntry.memberId} <> ${creatorId})::int`
		})
		.from(raceEntry)
		.where(eq(raceEntry.raceId, raceId));
	const [p] = await db.select({ n: count() }).from(racePhoto).where(eq(racePhoto.raceId, raceId));
	return { entries: r?.entries ?? 0, otherEntries: r?.others ?? 0, photos: p?.n ?? 0 };
}

export async function deleteRace(db: Db, actor: RaceActorWithRights, id: string): Promise<void> {
	let keys: string[] = [];
	await db.transaction(async (tx) => {
		const [cur] = await tx.select().from(race).where(eq(race.id, id)).limit(1);
		if (!cur) throw new DomainError('That race was not found.');
		const facts = await deletionFacts(tx, id, cur.createdBy);
		if (!canDeleteRace(actor, cur, facts))
			throw new RaceForbidden('Only a manager can delete a race that other members have entered.');
		const photoRows = await tx
			.select({ v: racePhoto.viewKey, t: racePhoto.thumbKey })
			.from(racePhoto)
			.where(eq(racePhoto.raceId, id));
		keys = photoRows.flatMap((r) => [r.v, r.t]);
		await tx.delete(race).where(eq(race.id, id));
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'race.deleted',
				targetType: 'race',
				targetId: id,
				detail: { entries: facts.entries, photos: facts.photos },
				ipAddress: actor.ip
			},
			tx
		);
	});
	// The rows are gone; now the stored files (best effort, so a storage hiccup never undoes the delete).
	for (const k of keys) {
		try {
			await deleteObject(k);
		} catch {
			/* an unreferenced object costs nothing and is never reachable */
		}
	}
}

// ============================================================ entries
/**
 * Saves (joins or changes) an entry. `forMemberId` is the signed-in member unless a manager acts for someone else;
 * the page passes the session's member id and only reads another id from the form for managers.
 */
export async function saveEntry(
	db: Db,
	actor: RaceActorWithRights,
	raceId: string,
	forMemberId: string,
	input: EntryInput,
	today: string = clubToday()
): Promise<void> {
	const forSomeoneElse = forMemberId !== actor.memberId;
	if (forSomeoneElse && !actor.canManage) throw new RaceForbidden();
	await db.transaction(async (tx) => {
		const [r] = await tx
			.select({ startsOn: race.startsOn })
			.from(race)
			.where(eq(race.id, raceId))
			.limit(1);
		if (!r) throw new DomainError('That race was not found.');
		if (forSomeoneElse) {
			const [m] = await tx
				.select({ id: member.id })
				.from(member)
				.where(and(eq(member.id, forMemberId), isNotNull(member.activatedAt)))
				.limit(1);
			if (!m) throw new DomainError('That member was not found.');
		}
		const v = validateEntry(input, hasStarted(r.startsOn, today));
		if (!v.ok) throw new DomainError(v.message);
		const [cur] = await tx
			.select({ id: raceEntry.id })
			.from(raceEntry)
			.where(and(eq(raceEntry.raceId, raceId), eq(raceEntry.memberId, forMemberId)))
			.limit(1);
		const values = {
			distance: v.value.distance,
			finishSeconds: v.value.finishSeconds,
			result: v.value.result,
			comments: v.value.comments
		};
		if (cur) {
			await tx
				.update(raceEntry)
				.set({
					...values,
					...(forSomeoneElse ? { addedBy: actor.memberId } : {}),
					updatedAt: new Date()
				})
				.where(eq(raceEntry.id, cur.id));
			if (forSomeoneElse)
				await writeAudit(
					{
						actorMemberId: actor.memberId,
						action: 'race.entry_edited_by_manager',
						targetType: 'race',
						targetId: raceId,
						detail: { memberId: forMemberId },
						ipAddress: actor.ip
					},
					tx
				);
		} else {
			await tx.insert(raceEntry).values({
				raceId,
				memberId: forMemberId,
				...values,
				addedBy: forSomeoneElse ? actor.memberId : null
			});
			if (forSomeoneElse)
				await writeAudit(
					{
						actorMemberId: actor.memberId,
						action: 'race.entry_added_for_member',
						targetType: 'race',
						targetId: raceId,
						detail: { memberId: forMemberId },
						ipAddress: actor.ip
					},
					tx
				);
		}
	});
}

/** A member leaves (removes their own entry), or a manager removes someone else's. */
export async function removeEntry(
	db: Db,
	actor: RaceActorWithRights,
	raceId: string,
	forMemberId: string
): Promise<void> {
	const forSomeoneElse = forMemberId !== actor.memberId;
	if (forSomeoneElse && !actor.canManage) throw new RaceForbidden();
	await db.transaction(async (tx) => {
		const gone = await tx
			.delete(raceEntry)
			.where(and(eq(raceEntry.raceId, raceId), eq(raceEntry.memberId, forMemberId)))
			.returning({ id: raceEntry.id });
		if (gone.length && forSomeoneElse) {
			await writeAudit(
				{
					actorMemberId: actor.memberId,
					action: 'race.entry_removed_by_manager',
					targetType: 'race',
					targetId: raceId,
					detail: { memberId: forMemberId },
					ipAddress: actor.ip
				},
				tx
			);
		}
	});
}
