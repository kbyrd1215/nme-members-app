// Race types: administration side (Phase 7a). Callers have already checked race.manage_types.
// (Races themselves arrive in 7b, which adds the race count to the list.)
import { and, asc, eq, max, ne, sql } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { raceType } from '../db/identity-schema.js';
import { writeAudit } from '../audit.js';
import { DomainError } from '../members/errors.js';
import type { ValidRaceType } from './rules.js';

export type RaceActor = { memberId: string; ip: string | null };

export async function listRaceTypes(db: Db) {
	const types = await db
		.select()
		.from(raceType)
		.orderBy(asc(raceType.sortOrder), asc(raceType.name));
	return types.map((t) => ({
		id: t.id,
		name: t.name,
		shortLabel: t.shortLabel,
		color: t.color,
		sortOrder: t.sortOrder,
		retired: t.retiredAt !== null,
		races: 0 // replaced by a real count in Phase 7b, when the race table exists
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
