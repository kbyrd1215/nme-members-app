// Articles: the write side and the administration reads (Phase 9b). Callers have already checked content.manage.
// Members read through visible.ts only. The audit log gets ids, the kind and field names only: never titles or text.
import { and, asc, count, desc, eq, ilike, isNotNull, type SQL } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { article, articleLink, member } from '../db/identity-schema.js';
import { writeAudit } from '../audit.js';
import { displayName } from '../members/display.js';
import { DomainError } from '../members/errors.js';
import { escapeLike } from '../profiles/directory-rules.js';
import { tryDeleteObjects } from '../races/photos.js';
import { clubToday } from '../../events/dates.js';
import { ADMIN_PAGE_SIZE, type ArticleKind } from '../../content/limits.js';
import { isKind, isUuid, type ValidArticle } from './rules.js';

export type ContentActor = { memberId: string; ip: string | null };

export type AdminFilters = {
	q: string;
	kind: ArticleKind | '';
	state: 'draft' | 'published' | '';
	authorId: string;
	page: number;
};

export async function listArticlesAdmin(db: Db, f: AdminFilters) {
	const where: (SQL | undefined)[] = [
		f.q ? ilike(article.title, `%${escapeLike(f.q)}%`) : undefined,
		f.kind ? eq(article.kind, f.kind) : undefined,
		f.state ? eq(article.state, f.state) : undefined,
		f.authorId && isUuid(f.authorId) ? eq(article.authorId, f.authorId) : undefined
	];
	const scope = and(...where);
	const [t] = await db.select({ n: count() }).from(article).where(scope);
	const total = t?.n ?? 0;
	const pages = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE));
	const page = Math.min(Math.max(1, f.page), pages);
	const rows = await db
		.select({
			id: article.id,
			kind: article.kind,
			title: article.title,
			state: article.state,
			publishedOn: article.publishedOn,
			updatedAt: article.updatedAt,
			id2: member.id,
			first: member.firstName,
			last: member.lastName,
			anon: member.anonymizedAt
		})
		.from(article)
		.innerJoin(member, eq(member.id, article.authorId))
		.where(scope)
		.orderBy(desc(article.updatedAt), desc(article.id))
		.limit(ADMIN_PAGE_SIZE)
		.offset((page - 1) * ADMIN_PAGE_SIZE);
	const items = rows.map((r) => ({
		id: r.id,
		kind: isKind(r.kind) ? r.kind : ('news' as const),
		title: r.title,
		published: r.state === 'published',
		publishedOn: r.publishedOn,
		authorName: displayName(
			{ id: r.id2, firstName: r.first, lastName: r.last, anonymizedAt: r.anon },
			{ memberId: '', isAdmin: true }
		),
		updatedAt: r.updatedAt
	}));
	return { items, total, pages, page };
}

export async function getArticleAdmin(db: Db, id: string) {
	if (!isUuid(id)) return null;
	const [a] = await db.select().from(article).where(eq(article.id, id)).limit(1);
	if (!a || !isKind(a.kind)) return null;
	const links = await db
		.select()
		.from(articleLink)
		.where(eq(articleLink.articleId, id))
		.orderBy(asc(articleLink.position));
	return { ...a, kind: a.kind, links };
}

/** Everyone who has activated an account, for the author picker. */
export async function authorChoices(db: Db) {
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
	return rows.map((m) => ({
		id: m.id,
		name:
			displayName(m, { memberId: '', isAdmin: true }) +
			(m.status === 'active' ? '' : ' (deactivated)')
	}));
}

async function assertAuthor(tx: Pick<Db, 'select'>, authorId: string) {
	const [m] = await tx
		.select({ id: member.id })
		.from(member)
		.where(eq(member.id, authorId))
		.limit(1);
	if (!m) throw new DomainError('Choose the author.');
}

/**
 * Creates (id null) or changes an article. `publish` true publishes it as part of the save (date defaults to today); false/null leaves
 * its state alone. Saving an already published article keeps it published. The links are replaced as a set.
 */
export async function saveArticle(
	db: Db,
	actor: ContentActor,
	kind: ArticleKind,
	id: string | null,
	v: ValidArticle,
	publish: boolean
): Promise<string> {
	return db.transaction(async (tx) => {
		await assertAuthor(tx, v.authorId);
		const now = new Date();
		let articleId = id;
		let wasPublished = false;
		const changed: string[] = [];
		if (id) {
			const [before] = await tx.select().from(article).where(eq(article.id, id)).limit(1);
			if (!before || before.kind !== kind) throw new DomainError('That article was not found.');
			wasPublished = before.state === 'published';
			if (before.title !== v.title) changed.push('title');
			if ((before.excerpt ?? null) !== v.excerpt) changed.push('excerpt');
			if (before.body !== v.body) changed.push('body');
			if (before.authorId !== v.authorId) changed.push('author');
			if (v.publishedOn !== null && before.publishedOn !== v.publishedOn) changed.push('date');
			const oldLinks = await tx
				.select()
				.from(articleLink)
				.where(eq(articleLink.articleId, id))
				.orderBy(asc(articleLink.position));
			if (
				JSON.stringify(oldLinks.map((l) => [l.label, l.url])) !==
				JSON.stringify(v.links.map((l) => [l.label, l.url]))
			)
				changed.push('links');
		}
		const becomesPublished = publish && !wasPublished;
		const publishedOn = v.publishedOn ?? (becomesPublished ? clubToday() : undefined);
		const set = {
			title: v.title,
			excerpt: v.excerpt,
			body: v.body,
			authorId: v.authorId,
			updatedBy: actor.memberId,
			updatedAt: now,
			...(publishedOn !== undefined ? { publishedOn } : {}),
			...(becomesPublished ? { state: 'published', publishedAt: now } : {})
		};
		if (articleId) {
			await tx.update(article).set(set).where(eq(article.id, articleId));
		} else {
			const [row] = await tx
				.insert(article)
				.values({
					kind,
					...set,
					state: becomesPublished ? 'published' : 'draft',
					publishedAt: becomesPublished ? now : null,
					createdBy: actor.memberId
				})
				.returning({ id: article.id });
			articleId = row.id;
		}
		await tx.delete(articleLink).where(eq(articleLink.articleId, articleId));
		for (const [i, l] of v.links.entries())
			await tx
				.insert(articleLink)
				.values({ articleId, position: i + 1, label: l.label, url: l.url });
		const base = {
			actorMemberId: actor.memberId,
			targetType: 'article',
			targetId: articleId,
			ipAddress: actor.ip
		};
		if (!id) await writeAudit({ ...base, action: 'content.article_created', detail: { kind } }, tx);
		else if (changed.length)
			await writeAudit(
				{ ...base, action: 'content.article_edited', detail: { kind, fields: changed } },
				tx
			);
		if (becomesPublished)
			await writeAudit({ ...base, action: 'content.article_published', detail: { kind } }, tx);
		return articleId;
	});
}

export async function setArticlePublished(
	db: Db,
	actor: ContentActor,
	id: string,
	published: boolean
): Promise<void> {
	await db.transaction(async (tx) => {
		const [a] = await tx.select().from(article).where(eq(article.id, id)).limit(1);
		if (!a) throw new DomainError('That article was not found.');
		if ((a.state === 'published') === published) return;
		if (published) {
			if (a.body.trim() === '') throw new DomainError('Enter the text before publishing.');
			await tx
				.update(article)
				.set({
					state: 'published',
					publishedAt: new Date(),
					publishedOn: a.publishedOn ?? clubToday(),
					updatedBy: actor.memberId,
					updatedAt: new Date()
				})
				.where(eq(article.id, id));
		} else {
			await tx
				.update(article)
				.set({ state: 'draft', updatedBy: actor.memberId, updatedAt: new Date() })
				.where(eq(article.id, id));
		}
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: published ? 'content.article_published' : 'content.article_unpublished',
				targetType: 'article',
				targetId: id,
				detail: { kind: a.kind },
				ipAddress: actor.ip
			},
			tx
		);
	});
}

/** Permanent. The article, its links and any photographs go; the files are removed afterwards, best effort. */
export async function deleteArticle(db: Db, actor: ContentActor, id: string): Promise<void> {
	let keys: (string | null)[] = [];
	await db.transaction(async (tx) => {
		const [a] = await tx.select().from(article).where(eq(article.id, id)).limit(1);
		if (!a) throw new DomainError('That article was not found.');
		keys = [a.coverViewKey, a.coverThumbKey];
		await tx.delete(article).where(eq(article.id, id));
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'content.article_deleted',
				targetType: 'article',
				targetId: id,
				detail: { kind: a.kind },
				ipAddress: actor.ip
			},
			tx
		);
	});
	await tryDeleteObjects(keys);
}
