// What members may read about articles (Phase 9b). The ONLY code member pages use to read the article tables: it never returns a
// draft or an unpublished article, and a draft, an unpublished article and a missing one all look the same (null).
import { and, asc, count, desc, eq } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { article, articleLink, member } from '../db/identity-schema.js';
import { displayName } from '../members/display.js';
import { VIEW_LIFETIME_SECONDS } from '../profiles/photo-rules.js';
import { presignGet, storageConfigured } from '../storage/r2.js';
import { LIST_PAGE_SIZE, type ArticleKind } from '../../content/limits.js';
import { excerptFor } from '../../content/format.js';
import { formatDateLong } from '../../events/dates.js';
import { isKind, isUuid } from './rules.js';

export type ContentViewer = { memberId: string; isAdmin: boolean };
export const contentViewer = (a: {
	memberId: string;
	permissions: ReadonlySet<string>;
}): ContentViewer => ({ memberId: a.memberId, isAdmin: a.permissions.has('member.view_admin') });

export type ArticleCard = {
	id: string;
	kind: ArticleKind;
	title: string;
	excerpt: string;
	dateText: string;
	authorName: string;
	thumbUrl: string | null;
};

/** A signed, one-hour address for a stored file, or null when there is none or storage is not set up. Files themselves stay private. */
async function signed(key: string | null): Promise<string | null> {
	if (!key || !storageConfigured()) return null;
	try {
		return await presignGet(key, VIEW_LIFETIME_SECONDS);
	} catch {
		return null;
	}
}
/** For the administration screens only: a signed address for a photograph, draft or published. */
export const adminCoverUrl = signed;

const dateText = (publishedOn: string | null): string =>
	publishedOn ? formatDateLong(publishedOn) : '';

type CardRow = {
	id: string;
	title: string;
	excerpt: string | null;
	body: string;
	publishedOn: string | null;
	thumbKey: string | null;
	mId: string;
	first: string;
	last: string;
	anon: Date | null;
};
async function card(r: CardRow, kind: ArticleKind, viewer: ContentViewer): Promise<ArticleCard> {
	return {
		id: r.id,
		kind,
		title: r.title,
		excerpt: excerptFor(r.excerpt, r.body),
		dateText: dateText(r.publishedOn),
		authorName: displayName(
			{ id: r.mId, firstName: r.first, lastName: r.last, anonymizedAt: r.anon },
			viewer
		),
		thumbUrl: await signed(r.thumbKey)
	};
}

/** The newest published items of both kinds, for the dashboard. */
export async function recentPublished(
	db: Db,
	viewer: ContentViewer,
	limit: number
): Promise<ArticleCard[]> {
	const rows = await db
		.select({
			id: article.id,
			kind: article.kind,
			title: article.title,
			excerpt: article.excerpt,
			body: article.body,
			publishedOn: article.publishedOn,
			thumbKey: article.coverThumbKey,
			mId: member.id,
			first: member.firstName,
			last: member.lastName,
			anon: member.anonymizedAt
		})
		.from(article)
		.innerJoin(member, eq(member.id, article.authorId))
		.where(eq(article.state, 'published'))
		.orderBy(desc(article.publishedOn), desc(article.publishedAt), desc(article.id))
		.limit(limit);
	return Promise.all(
		rows
			.filter((r): r is typeof r & { kind: ArticleKind } => isKind(r.kind))
			.map((r) => card(r, r.kind, viewer))
	);
}

/** One page of published articles of one kind, newest first. */
export async function listPublished(
	db: Db,
	viewer: ContentViewer,
	kind: ArticleKind,
	page: number
) {
	const scope = and(eq(article.state, 'published'), eq(article.kind, kind));
	const [t] = await db.select({ n: count() }).from(article).where(scope);
	const total = t?.n ?? 0;
	const pages = Math.max(1, Math.ceil(total / LIST_PAGE_SIZE));
	const p = Math.min(Math.max(1, page), pages);
	const rows = await db
		.select({
			id: article.id,
			title: article.title,
			excerpt: article.excerpt,
			body: article.body,
			publishedOn: article.publishedOn,
			thumbKey: article.coverThumbKey,
			mId: member.id,
			first: member.firstName,
			last: member.lastName,
			anon: member.anonymizedAt
		})
		.from(article)
		.innerJoin(member, eq(member.id, article.authorId))
		.where(scope)
		.orderBy(desc(article.publishedOn), desc(article.publishedAt), desc(article.id))
		.limit(LIST_PAGE_SIZE)
		.offset((p - 1) * LIST_PAGE_SIZE);
	const items = await Promise.all(rows.map((r) => card(r, kind, viewer)));
	return { items, total, pages, page: p };
}

/** One published article with its links, or null. */
export async function getPublished(db: Db, viewer: ContentViewer, id: string) {
	if (!isUuid(id)) return null;
	const [r] = await db
		.select({
			id: article.id,
			kind: article.kind,
			title: article.title,
			body: article.body,
			publishedOn: article.publishedOn,
			coverKey: article.coverViewKey,
			coverAlt: article.coverAlt,
			mId: member.id,
			first: member.firstName,
			last: member.lastName,
			anon: member.anonymizedAt
		})
		.from(article)
		.innerJoin(member, eq(member.id, article.authorId))
		.where(and(eq(article.id, id), eq(article.state, 'published')))
		.limit(1);
	if (!r || !isKind(r.kind)) return null;
	const links = await db
		.select({ label: articleLink.label, url: articleLink.url })
		.from(articleLink)
		.where(eq(articleLink.articleId, id))
		.orderBy(asc(articleLink.position));
	return {
		id: r.id,
		kind: r.kind,
		title: r.title,
		body: r.body,
		dateText: dateText(r.publishedOn),
		authorName: displayName(
			{ id: r.mId, firstName: r.first, lastName: r.last, anonymizedAt: r.anon },
			viewer
		),
		coverUrl: await signed(r.coverKey),
		coverAlt: r.coverAlt ?? '',
		links
	};
}
