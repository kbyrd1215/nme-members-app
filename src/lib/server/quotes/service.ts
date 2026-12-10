// Dashboard quotes (Phase 4b). Callers have already checked quote.manage (admin side). The dashboard only reads one random active quote.
import { and, count, desc, eq, ilike, or, sql } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { quote } from '../db/identity-schema.js';
import { writeAudit } from '../audit.js';
import { DomainError } from '../members/errors.js';
import { escapeLike } from '../profiles/directory-rules.js';
import { QUOTE_PAGE_SIZE, type ValidQuote } from './rules.js';

export type QuoteActor = { memberId: string; ip: string | null };

export async function listQuotes(db: Db, opts: { q: string; page: number }) {
	const term = opts.q.trim();
	const where = term
		? or(ilike(quote.text, `%${escapeLike(term)}%`), ilike(quote.author, `%${escapeLike(term)}%`))
		: undefined;
	const [{ total }] = await db.select({ total: count() }).from(quote).where(where);
	const [{ activeTotal }] = await db
		.select({ activeTotal: count() })
		.from(quote)
		.where(and(where, eq(quote.active, true)));
	const pages = Math.max(1, Math.ceil(total / QUOTE_PAGE_SIZE));
	const page = Math.min(opts.page, pages);
	const rows = await db
		.select({ id: quote.id, text: quote.text, author: quote.author, active: quote.active })
		.from(quote)
		.where(where)
		.orderBy(desc(quote.createdAt), desc(quote.id))
		.limit(QUOTE_PAGE_SIZE)
		.offset((page - 1) * QUOTE_PAGE_SIZE);
	return { rows, total, activeTotal, page, pages };
}

export async function getQuote(db: Db, id: string) {
	const [r] = await db
		.select({ id: quote.id, text: quote.text, author: quote.author, active: quote.active })
		.from(quote)
		.where(eq(quote.id, id))
		.limit(1);
	return r ?? null;
}

export async function createQuote(db: Db, actor: QuoteActor, input: ValidQuote) {
	await db.transaction(async (tx) => {
		const [q] = await tx
			.insert(quote)
			.values({ text: input.text, author: input.author, createdBy: actor.memberId })
			.returning({ id: quote.id });
		// The audit row records the id and the action only.
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'quote.created',
				targetType: 'quote',
				targetId: q.id,
				ipAddress: actor.ip
			},
			tx
		);
	});
}

export async function editQuote(db: Db, actor: QuoteActor, id: string, input: ValidQuote) {
	await db.transaction(async (tx) => {
		const updated = await tx
			.update(quote)
			.set({ text: input.text, author: input.author, updatedAt: new Date() })
			.where(eq(quote.id, id))
			.returning({ id: quote.id });
		if (updated.length === 0) throw new DomainError('That quote was not found.');
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'quote.edited',
				targetType: 'quote',
				targetId: id,
				ipAddress: actor.ip
			},
			tx
		);
	});
}

export async function setQuoteActive(db: Db, actor: QuoteActor, id: string, active: boolean) {
	await db.transaction(async (tx) => {
		const updated = await tx
			.update(quote)
			.set({ active, updatedAt: new Date() })
			.where(eq(quote.id, id))
			.returning({ id: quote.id });
		if (updated.length === 0) throw new DomainError('That quote was not found.');
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: active ? 'quote.activated' : 'quote.deactivated',
				targetType: 'quote',
				targetId: id,
				ipAddress: actor.ip
			},
			tx
		);
	});
}

/** Permanent (REQ-DASH-004). Quotes have no history to protect; the audit row keeps the fact that it was deleted. */
export async function deleteQuote(db: Db, actor: QuoteActor, id: string) {
	await db.transaction(async (tx) => {
		const deleted = await tx.delete(quote).where(eq(quote.id, id)).returning({ id: quote.id });
		if (deleted.length === 0) throw new DomainError('That quote was not found.');
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'quote.deleted',
				targetType: 'quote',
				targetId: id,
				ipAddress: actor.ip
			},
			tx
		);
	});
}

/** One random active quote, chosen by the database. Null when there are none (the dashboard then hides the panel). */
export async function randomActiveQuote(
	db: Db
): Promise<{ text: string; author: string | null } | null> {
	const [r] = await db
		.select({ text: quote.text, author: quote.author })
		.from(quote)
		.where(eq(quote.active, true))
		.orderBy(sql`random()`)
		.limit(1);
	return r ?? null;
}
