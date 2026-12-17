// Sponsors: the write side and the administration reads (Phase 9a). Callers have already checked sponsor.manage.
// Members read through visible.ts only. The audit log gets ids only: never names, descriptions, notes or addresses.
import { asc, eq, sql } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { sponsor } from '../db/identity-schema.js';
import { writeAudit } from '../audit.js';
import { DomainError } from '../members/errors.js';
import { movedOrder, type ValidSponsor } from './rules.js';
import { tryDeleteObjects } from '../races/photos.js';

export type SponsorActor = { memberId: string; ip: string | null };

export type SponsorAdminRow = {
	id: string;
	name: string;
	hidden: boolean;
	hasLogo: boolean;
	website: string | null;
	position: number;
};

export async function listSponsorsAdmin(db: Db, search = ''): Promise<SponsorAdminRow[]> {
	const rows = await db
		.select({
			id: sponsor.id,
			name: sponsor.name,
			hidden: sponsor.hidden,
			logoKey: sponsor.logoKey,
			websiteUrl: sponsor.websiteUrl,
			position: sponsor.position
		})
		.from(sponsor)
		.orderBy(asc(sponsor.position), asc(sponsor.id));
	const q = search.trim().toLowerCase();
	return rows
		.filter((r) => q === '' || r.name.toLowerCase().includes(q))
		.map((r) => ({
			id: r.id,
			name: r.name,
			hidden: r.hidden,
			hasLogo: r.logoKey !== null,
			website: r.websiteUrl,
			position: r.position
		}));
}

export async function getSponsorAdmin(db: Db, id: string) {
	const [s] = await db.select().from(sponsor).where(eq(sponsor.id, id)).limit(1);
	return s ?? null;
}

export async function createSponsor(db: Db, actor: SponsorActor, v: ValidSponsor): Promise<string> {
	return db.transaction(async (tx) => {
		const [last] = await tx
			.select({ max: sql<number>`coalesce(max(${sponsor.position}), 0)` })
			.from(sponsor);
		const [row] = await tx
			.insert(sponsor)
			.values({
				name: v.name,
				description: v.description,
				websiteUrl: v.websiteUrl,
				notes: v.notes,
				position: (last?.max ?? 0) + 1
			})
			.returning({ id: sponsor.id });
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'sponsor.created',
				targetType: 'sponsor',
				targetId: row.id,
				ipAddress: actor.ip
			},
			tx
		);
		return row.id;
	});
}

export async function editSponsor(
	db: Db,
	actor: SponsorActor,
	id: string,
	v: ValidSponsor
): Promise<void> {
	await db.transaction(async (tx) => {
		const [before] = await tx.select().from(sponsor).where(eq(sponsor.id, id)).limit(1);
		if (!before) throw new DomainError('That sponsor was not found.');
		const changed: string[] = [];
		if (before.name !== v.name) changed.push('name');
		if (before.description !== v.description) changed.push('description');
		if (before.websiteUrl !== v.websiteUrl) changed.push('website');
		if (before.notes !== v.notes) changed.push('notes');
		if (changed.length === 0) return;
		await tx
			.update(sponsor)
			.set({
				name: v.name,
				description: v.description,
				websiteUrl: v.websiteUrl,
				notes: v.notes,
				updatedAt: new Date()
			})
			.where(eq(sponsor.id, id));
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'sponsor.edited',
				targetType: 'sponsor',
				targetId: id,
				detail: { fields: changed },
				ipAddress: actor.ip
			},
			tx
		);
	});
}

export async function setSponsorHidden(
	db: Db,
	actor: SponsorActor,
	id: string,
	hidden: boolean
): Promise<void> {
	await db.transaction(async (tx) => {
		const [s] = await tx
			.select({ hidden: sponsor.hidden })
			.from(sponsor)
			.where(eq(sponsor.id, id))
			.limit(1);
		if (!s) throw new DomainError('That sponsor was not found.');
		if (s.hidden === hidden) return;
		await tx.update(sponsor).set({ hidden, updatedAt: new Date() }).where(eq(sponsor.id, id));
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: hidden ? 'sponsor.hidden' : 'sponsor.shown',
				targetType: 'sponsor',
				targetId: id,
				ipAddress: actor.ip
			},
			tx
		);
	});
}

/**
 * Moves one sponsor a place. Every sponsor is renumbered 1..n in the same transaction, so two administrators moving at once can
 * never leave two sponsors with the same place, and an earlier gap or duplicate is repaired.
 */
export async function moveSponsor(
	db: Db,
	actor: SponsorActor,
	id: string,
	direction: 'up' | 'down'
): Promise<void> {
	await db.transaction(async (tx) => {
		const rows = await tx
			.select({ id: sponsor.id, position: sponsor.position })
			.from(sponsor)
			.orderBy(asc(sponsor.position), asc(sponsor.id))
			.for('update');
		const before = rows.map((r) => r.id);
		if (!before.includes(id)) throw new DomainError('That sponsor was not found.');
		const after = movedOrder(before, id, direction);
		for (const [i, sid] of after.entries()) {
			const current = rows.find((r) => r.id === sid);
			if (current && current.position !== i + 1)
				await tx
					.update(sponsor)
					.set({ position: i + 1 })
					.where(eq(sponsor.id, sid));
		}
		if (after.some((x, i) => x !== before[i]))
			await writeAudit(
				{
					actorMemberId: actor.memberId,
					action: 'sponsor.moved',
					targetType: 'sponsor',
					targetId: id,
					detail: { direction },
					ipAddress: actor.ip
				},
				tx
			);
	});
}

/** Permanent. The logo file is removed afterwards, best effort, so a storage problem never undoes the delete. */
export async function deleteSponsor(db: Db, actor: SponsorActor, id: string): Promise<void> {
	let key: string | null = null;
	await db.transaction(async (tx) => {
		const [s] = await tx
			.select({ logoKey: sponsor.logoKey })
			.from(sponsor)
			.where(eq(sponsor.id, id))
			.limit(1);
		if (!s) throw new DomainError('That sponsor was not found.');
		key = s.logoKey;
		await tx.delete(sponsor).where(eq(sponsor.id, id));
		const rest = await tx
			.select({ id: sponsor.id })
			.from(sponsor)
			.orderBy(asc(sponsor.position), asc(sponsor.id));
		for (const [i, r] of rest.entries())
			await tx
				.update(sponsor)
				.set({ position: i + 1 })
				.where(eq(sponsor.id, r.id));
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'sponsor.deleted',
				targetType: 'sponsor',
				targetId: id,
				ipAddress: actor.ip
			},
			tx
		);
	});
	await tryDeleteObjects([key]);
}

export async function removeLogo(db: Db, actor: SponsorActor, id: string): Promise<void> {
	let key: string | null = null;
	await db.transaction(async (tx) => {
		const [s] = await tx
			.select({ logoKey: sponsor.logoKey })
			.from(sponsor)
			.where(eq(sponsor.id, id))
			.limit(1);
		if (!s) throw new DomainError('That sponsor was not found.');
		if (!s.logoKey) return;
		key = s.logoKey;
		await tx
			.update(sponsor)
			.set({ logoKey: null, logoBytes: null, updatedAt: new Date() })
			.where(eq(sponsor.id, id));
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'sponsor.logo_removed',
				targetType: 'sponsor',
				targetId: id,
				ipAddress: actor.ip
			},
			tx
		);
	});
	await tryDeleteObjects([key]);
}
