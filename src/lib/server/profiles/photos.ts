// Profile photograph workflow: ticket -> direct upload to R2 -> server verifies -> becomes the member's photo.
// The member id always comes from the signed-in session (the caller passes actor.memberId), never from the request.
import { and, count, eq, gt, lt } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { memberProfile, photoUpload } from '../db/identity-schema.js';
import { writeAudit } from '../audit.js';
import { DomainError } from '../members/errors.js';
import {
	copyObject,
	deleteObject,
	headObject,
	presignGet,
	presignPut,
	readStart,
	storageConfigured
} from '../storage/r2.js';
import {
	MAX_OPEN_TICKETS,
	MAX_PHOTO_BYTES,
	newPendingKey,
	newPhotoKey,
	PHOTO_CONTENT_TYPE,
	TICKET_LIFETIME_SECONDS,
	VIEW_LIFETIME_SECONDS,
	looksLikeJpeg
} from './photo-rules.js';
import { isUuid } from './validation.js';

export type PhotoActor = { memberId: string; ip: string | null };

/** Best effort: a failed cleanup leaves an unreferenced file, never a broken profile. */
async function tryDelete(key: string | null | undefined) {
	if (!key) return;
	try {
		await deleteObject(key);
	} catch {
		/* the lifecycle rule or a later cleanup will remove it */
	}
}

export async function signedPhotoUrl(key: string | null): Promise<string | null> {
	if (!key || !storageConfigured()) return null;
	try {
		return await presignGet(key, VIEW_LIFETIME_SECONDS);
	} catch {
		return null;
	}
}

export async function getPhotoKey(db: Db, memberId: string): Promise<string | null> {
	const [r] = await db
		.select({ k: memberProfile.photoKey })
		.from(memberProfile)
		.where(eq(memberProfile.memberId, memberId))
		.limit(1);
	return r?.k ?? null;
}

export async function issueUpload(db: Db, actor: PhotoActor) {
	if (!storageConfigured())
		throw new DomainError('Photo upload is not set up yet. Ask an administrator.');
	const now = new Date();
	await db
		.delete(photoUpload)
		.where(and(eq(photoUpload.memberId, actor.memberId), lt(photoUpload.expiresAt, now)));
	const [open] = await db
		.select({ n: count() })
		.from(photoUpload)
		.where(and(eq(photoUpload.memberId, actor.memberId), gt(photoUpload.expiresAt, now)));
	if ((open?.n ?? 0) >= MAX_OPEN_TICKETS)
		throw new DomainError('Too many uploads in progress. Wait a few minutes and try again.');
	const key = newPendingKey();
	const [ticket] = await db
		.insert(photoUpload)
		.values({
			memberId: actor.memberId,
			objectKey: key,
			contentType: PHOTO_CONTENT_TYPE,
			expiresAt: new Date(now.getTime() + TICKET_LIFETIME_SECONDS * 1000)
		})
		.returning({ id: photoUpload.id });
	const uploadUrl = await presignPut(key, PHOTO_CONTENT_TYPE, TICKET_LIFETIME_SECONDS);
	return {
		ticketId: ticket.id,
		uploadUrl,
		contentType: PHOTO_CONTENT_TYPE,
		maxBytes: MAX_PHOTO_BYTES
	};
}

export async function confirmUpload(db: Db, actor: PhotoActor, ticketId: string) {
	if (!isUuid(ticketId)) throw new DomainError('That upload is not valid. Choose the photo again.');
	const [ticket] = await db
		.select()
		.from(photoUpload)
		.where(
			and(
				eq(photoUpload.id, ticketId),
				eq(photoUpload.memberId, actor.memberId),
				gt(photoUpload.expiresAt, new Date())
			)
		)
		.limit(1);
	if (!ticket) throw new DomainError('That upload has expired. Choose the photo again.');

	const reject = async (message: string): Promise<never> => {
		await tryDelete(ticket.objectKey);
		await db.delete(photoUpload).where(eq(photoUpload.id, ticket.id));
		throw new DomainError(message);
	};

	const head = await headObject(ticket.objectKey);
	if (!head) return reject('The upload did not arrive. Please try again.');
	if (head.size === 0 || head.size > MAX_PHOTO_BYTES)
		return reject('The picture is too large. Choose a smaller one (2 MB at most).');
	const first = await readStart(ticket.objectKey, 3);
	if (!first || !looksLikeJpeg(first))
		return reject('That file is not a picture the site can use. Choose a JPEG, PNG or WebP image.');

	const newKey = newPhotoKey();
	await copyObject(ticket.objectKey, newKey);
	const previous = await getPhotoKey(db, actor.memberId);
	await db.transaction(async (tx) => {
		await tx
			.insert(memberProfile)
			.values({ memberId: actor.memberId, photoKey: newKey, photoUpdatedAt: new Date() })
			.onConflictDoUpdate({
				target: memberProfile.memberId,
				set: { photoKey: newKey, photoUpdatedAt: new Date(), updatedAt: new Date() }
			});
		await tx.delete(photoUpload).where(eq(photoUpload.id, ticket.id));
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'profile.photo_set',
				targetType: 'member',
				targetId: actor.memberId,
				detail: { replaced: previous !== null },
				ipAddress: actor.ip
			},
			tx
		);
	});
	await tryDelete(ticket.objectKey);
	await tryDelete(previous);
}

async function clearPhoto(
	db: Db,
	memberId: string,
	audit: { actor: PhotoActor; action: string }
): Promise<boolean> {
	const key = await getPhotoKey(db, memberId);
	if (!key) return false;
	await db.transaction(async (tx) => {
		await tx
			.update(memberProfile)
			.set({ photoKey: null, photoUpdatedAt: new Date(), updatedAt: new Date() })
			.where(eq(memberProfile.memberId, memberId));
		await writeAudit(
			{
				actorMemberId: audit.actor.memberId,
				action: audit.action,
				targetType: 'member',
				targetId: memberId,
				ipAddress: audit.actor.ip
			},
			tx
		);
	});
	await tryDelete(key);
	return true;
}

export const removeOwnPhoto = (db: Db, actor: PhotoActor) =>
	clearPhoto(db, actor.memberId, { actor, action: 'profile.photo_removed' });

/** The route must hold member.edit. */
export const removePhotoByAdmin = (db: Db, actor: PhotoActor, memberId: string) =>
	clearPhoto(db, memberId, { actor, action: 'member.photo_removed_by_admin' });
