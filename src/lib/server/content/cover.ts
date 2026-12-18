// Article cover photographs (Phase 9c): ticket -> direct upload of two JPEGs to R2 -> server verifies both -> article row updated.
// The same flow as race photographs, with one cover per article and a required description (alt text). Callers have checked
// content.manage; the member always comes from the session. The audit log gets ids and the kind only: never the description.
import { and, count, eq, gt, lt } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { article, contentImageUpload } from '../db/identity-schema.js';
import { writeAudit } from '../audit.js';
import { DomainError } from '../members/errors.js';
import {
	isPendingKey,
	looksLikeJpeg,
	MAX_OPEN_TICKETS,
	newPendingKey,
	PHOTO_CONTENT_TYPE,
	TICKET_LIFETIME_SECONDS
} from '../profiles/photo-rules.js';
import { tryDeleteObjects } from '../races/photos.js';
import { copyObject, headObject, presignPut, readStart, storageConfigured } from '../storage/r2.js';
import { MAX_THUMB_BYTES, MAX_VIEW_BYTES } from '../../races/photos.js';
import { isUuid, validateCoverAlt } from './rules.js';

export type CoverActor = { memberId: string; ip: string | null };
export const newCoverKey = (): string => `articles/${crypto.randomUUID()}`;

async function kindOf(db: Pick<Db, 'select'>, id: string): Promise<string | null> {
	if (!isUuid(id)) return null;
	const [a] = await db
		.select({ kind: article.kind })
		.from(article)
		.where(eq(article.id, id))
		.limit(1);
	return a?.kind ?? null;
}

export async function issueCoverUpload(db: Db, actor: CoverActor, articleId: string) {
	if (!storageConfigured())
		throw new DomainError('Photograph upload is not set up yet. Ask an administrator.');
	if (!(await kindOf(db, articleId))) throw new DomainError('That article was not found.');
	const now = new Date();
	await db
		.delete(contentImageUpload)
		.where(
			and(eq(contentImageUpload.memberId, actor.memberId), lt(contentImageUpload.expiresAt, now))
		);
	const [open] = await db
		.select({ n: count() })
		.from(contentImageUpload)
		.where(
			and(eq(contentImageUpload.memberId, actor.memberId), gt(contentImageUpload.expiresAt, now))
		);
	if ((open?.n ?? 0) >= MAX_OPEN_TICKETS)
		throw new DomainError('Too many uploads in progress. Wait a few minutes and try again.');
	const viewKey = newPendingKey();
	const thumbKey = newPendingKey();
	const [ticket] = await db
		.insert(contentImageUpload)
		.values({
			targetType: 'article',
			targetId: articleId,
			memberId: actor.memberId,
			viewKey,
			thumbKey,
			expiresAt: new Date(now.getTime() + TICKET_LIFETIME_SECONDS * 1000)
		})
		.returning({ id: contentImageUpload.id });
	const [viewUploadUrl, thumbUploadUrl] = await Promise.all([
		presignPut(viewKey, PHOTO_CONTENT_TYPE, TICKET_LIFETIME_SECONDS),
		presignPut(thumbKey, PHOTO_CONTENT_TYPE, TICKET_LIFETIME_SECONDS)
	]);
	return { ticketId: ticket.id, viewUploadUrl, thumbUploadUrl, contentType: PHOTO_CONTENT_TYPE };
}

export async function confirmCover(
	db: Db,
	actor: CoverActor,
	articleId: string,
	ticketId: string,
	altRaw: string
): Promise<void> {
	if (!isUuid(ticketId) || !isUuid(articleId))
		throw new DomainError('That upload is not valid. Choose the picture again.');
	const [ticket] = await db
		.select()
		.from(contentImageUpload)
		.where(
			and(
				eq(contentImageUpload.id, ticketId),
				eq(contentImageUpload.memberId, actor.memberId),
				eq(contentImageUpload.targetType, 'article'),
				eq(contentImageUpload.targetId, articleId),
				gt(contentImageUpload.expiresAt, new Date())
			)
		)
		.limit(1);
	if (!ticket) throw new DomainError('That upload has expired. Choose the picture again.');
	const thumbPending = ticket.thumbKey;
	if (!thumbPending || !isPendingKey(ticket.viewKey) || !isPendingKey(thumbPending))
		throw new DomainError('That upload is not valid. Choose the picture again.');

	const reject = async (message: string): Promise<never> => {
		await tryDeleteObjects([ticket.viewKey, thumbPending]);
		await db.delete(contentImageUpload).where(eq(contentImageUpload.id, ticket.id));
		throw new DomainError(message);
	};

	const alt = validateCoverAlt(altRaw);
	if (!alt.ok) return reject(alt.message);
	if (!(await kindOf(db, articleId))) return reject('That article was not found.');
	const [viewHead, thumbHead] = await Promise.all([
		headObject(ticket.viewKey),
		headObject(thumbPending)
	]);
	if (!viewHead || !thumbHead) return reject('The upload did not arrive. Please try again.');
	if (viewHead.size === 0 || viewHead.size > MAX_VIEW_BYTES)
		return reject('The picture is too large. Choose a smaller one.');
	if (thumbHead.size === 0 || thumbHead.size > MAX_THUMB_BYTES)
		return reject('The picture is too large. Choose a smaller one.');
	const [viewFirst, thumbFirst] = await Promise.all([
		readStart(ticket.viewKey, 3),
		readStart(thumbPending, 3)
	]);
	if (!viewFirst || !thumbFirst || !looksLikeJpeg(viewFirst) || !looksLikeJpeg(thumbFirst))
		return reject('That file is not a picture the site can use. Choose a JPEG, PNG or WebP image.');

	const viewKey = newCoverKey();
	const thumbKey = newCoverKey();
	await copyObject(ticket.viewKey, viewKey);
	await copyObject(thumbPending, thumbKey);
	let old: (string | null)[] = [];
	try {
		await db.transaction(async (tx) => {
			const [a] = await tx
				.select({ kind: article.kind, v: article.coverViewKey, t: article.coverThumbKey })
				.from(article)
				.where(eq(article.id, articleId))
				.for('update')
				.limit(1);
			if (!a) throw new DomainError('That article was not found.');
			old = [a.v, a.t];
			await tx
				.update(article)
				.set({
					coverViewKey: viewKey,
					coverThumbKey: thumbKey,
					coverViewBytes: viewHead.size,
					coverThumbBytes: thumbHead.size,
					coverAlt: alt.value,
					updatedBy: actor.memberId,
					updatedAt: new Date()
				})
				.where(eq(article.id, articleId));
			await tx.delete(contentImageUpload).where(eq(contentImageUpload.id, ticket.id));
			await writeAudit(
				{
					actorMemberId: actor.memberId,
					action: 'content.photo_set',
					targetType: 'article',
					targetId: articleId,
					detail: { kind: a.kind },
					ipAddress: actor.ip
				},
				tx
			);
		});
	} catch (e) {
		await tryDeleteObjects([viewKey, thumbKey, ticket.viewKey, thumbPending]);
		await db.delete(contentImageUpload).where(eq(contentImageUpload.id, ticket.id));
		throw e;
	}
	await tryDeleteObjects([ticket.viewKey, thumbPending, ...old]);
}

/** Changes only the description of the existing photograph. */
export async function setCoverAlt(
	db: Db,
	actor: CoverActor,
	articleId: string,
	altRaw: string
): Promise<void> {
	const alt = validateCoverAlt(altRaw);
	if (!alt.ok) throw new DomainError(alt.message);
	await db.transaction(async (tx) => {
		const [a] = await tx
			.select({ kind: article.kind, v: article.coverViewKey })
			.from(article)
			.where(eq(article.id, articleId))
			.limit(1);
		if (!a) throw new DomainError('That article was not found.');
		if (!a.v) throw new DomainError('This article has no photograph.');
		await tx
			.update(article)
			.set({ coverAlt: alt.value, updatedBy: actor.memberId, updatedAt: new Date() })
			.where(eq(article.id, articleId));
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'content.article_edited',
				targetType: 'article',
				targetId: articleId,
				detail: { kind: a.kind, fields: ['photo_description'] },
				ipAddress: actor.ip
			},
			tx
		);
	});
}

export async function removeCover(db: Db, actor: CoverActor, articleId: string): Promise<void> {
	if (!isUuid(articleId)) throw new DomainError('That article was not found.');
	let keys: (string | null)[] = [];
	await db.transaction(async (tx) => {
		const [a] = await tx
			.select({ kind: article.kind, v: article.coverViewKey, t: article.coverThumbKey })
			.from(article)
			.where(eq(article.id, articleId))
			.for('update')
			.limit(1);
		if (!a) throw new DomainError('That article was not found.');
		if (!a.v) return;
		keys = [a.v, a.t];
		await tx
			.update(article)
			.set({
				coverViewKey: null,
				coverThumbKey: null,
				coverViewBytes: null,
				coverThumbBytes: null,
				coverAlt: null,
				updatedBy: actor.memberId,
				updatedAt: new Date()
			})
			.where(eq(article.id, articleId));
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'content.photo_removed',
				targetType: 'article',
				targetId: articleId,
				detail: { kind: a.kind },
				ipAddress: actor.ip
			},
			tx
		);
	});
	await tryDeleteObjects(keys);
}
