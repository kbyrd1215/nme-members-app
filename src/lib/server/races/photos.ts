// Race photographs (Phase 7c): ticket -> direct upload of two JPEGs to R2 -> server verifies both -> row inserted.
// Same pattern as profile photographs, with two keys. The member always comes from the session.
import { and, count, eq, gt, lt } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { race, racePhoto, racePhotoUpload } from '../db/identity-schema.js';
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
import {
	copyObject,
	deleteObject,
	headObject,
	presignPut,
	readStart,
	storageConfigured
} from '../storage/r2.js';
import { clubToday } from '../../events/dates.js';
import { hasStarted } from '../../races/rules.js';
import { MAX_PHOTOS_PER_MEMBER, MAX_THUMB_BYTES, MAX_VIEW_BYTES } from '../../races/photos.js';
import { RaceForbidden, type RaceActorWithRights } from './service.js';
import { isUuid } from './rules.js';

export type PhotoActor = { memberId: string; ip: string | null };

export const newRacePhotoKey = (): string => `races/${crypto.randomUUID()}`;

/** Best effort: a failed cleanup leaves an unreferenced file, never a broken page. */
export async function tryDeleteObjects(
	keys: readonly (string | null | undefined)[]
): Promise<void> {
	for (const k of keys) {
		if (!k) continue;
		try {
			await deleteObject(k);
		} catch {
			/* the lifecycle rule (pending/) or a later clean-up removes it */
		}
	}
}

async function startedRace(
	db: Pick<Db, 'select'>,
	raceId: string,
	today: string
): Promise<boolean> {
	if (!isUuid(raceId)) return false;
	const [r] = await db
		.select({ startsOn: race.startsOn })
		.from(race)
		.where(eq(race.id, raceId))
		.limit(1);
	return r ? hasStarted(r.startsOn, today) : false;
}

export async function issueRacePhotoUpload(
	db: Db,
	actor: PhotoActor,
	raceId: string,
	today: string = clubToday()
) {
	if (!storageConfigured())
		throw new DomainError('Photo upload is not set up yet. Ask an administrator.');
	if (!(await startedRace(db, raceId, today)))
		throw new DomainError('Photographs can be added once the race has started.');
	const now = new Date();
	await db
		.delete(racePhotoUpload)
		.where(and(eq(racePhotoUpload.memberId, actor.memberId), lt(racePhotoUpload.expiresAt, now)));
	const [have] = await db
		.select({ n: count() })
		.from(racePhoto)
		.where(and(eq(racePhoto.raceId, raceId), eq(racePhoto.memberId, actor.memberId)));
	if ((have?.n ?? 0) >= MAX_PHOTOS_PER_MEMBER)
		throw new DomainError(
			`You have already added ${MAX_PHOTOS_PER_MEMBER} photographs to this race. Remove one to add another.`
		);
	const [open] = await db
		.select({ n: count() })
		.from(racePhotoUpload)
		.where(and(eq(racePhotoUpload.memberId, actor.memberId), gt(racePhotoUpload.expiresAt, now)));
	if ((open?.n ?? 0) >= MAX_OPEN_TICKETS)
		throw new DomainError('Too many uploads in progress. Wait a few minutes and try again.');
	const viewKey = newPendingKey();
	const thumbKey = newPendingKey();
	const [ticket] = await db
		.insert(racePhotoUpload)
		.values({
			memberId: actor.memberId,
			raceId,
			viewKey,
			thumbKey,
			expiresAt: new Date(now.getTime() + TICKET_LIFETIME_SECONDS * 1000)
		})
		.returning({ id: racePhotoUpload.id });
	const [viewUploadUrl, thumbUploadUrl] = await Promise.all([
		presignPut(viewKey, PHOTO_CONTENT_TYPE, TICKET_LIFETIME_SECONDS),
		presignPut(thumbKey, PHOTO_CONTENT_TYPE, TICKET_LIFETIME_SECONDS)
	]);
	return { ticketId: ticket.id, viewUploadUrl, thumbUploadUrl, contentType: PHOTO_CONTENT_TYPE };
}

export async function confirmRacePhoto(
	db: Db,
	actor: PhotoActor,
	raceId: string,
	ticketId: string,
	today: string = clubToday()
): Promise<void> {
	if (!isUuid(ticketId) || !isUuid(raceId))
		throw new DomainError('That upload is not valid. Choose the picture again.');
	const [ticket] = await db
		.select()
		.from(racePhotoUpload)
		.where(
			and(
				eq(racePhotoUpload.id, ticketId),
				eq(racePhotoUpload.memberId, actor.memberId),
				eq(racePhotoUpload.raceId, raceId),
				gt(racePhotoUpload.expiresAt, new Date())
			)
		)
		.limit(1);
	if (!ticket) throw new DomainError('That upload has expired. Choose the picture again.');
	if (!isPendingKey(ticket.viewKey) || !isPendingKey(ticket.thumbKey))
		throw new DomainError('That upload is not valid. Choose the picture again.');

	const reject = async (message: string): Promise<never> => {
		await tryDeleteObjects([ticket.viewKey, ticket.thumbKey]);
		await db.delete(racePhotoUpload).where(eq(racePhotoUpload.id, ticket.id));
		throw new DomainError(message);
	};

	if (!(await startedRace(db, raceId, today)))
		return reject('Photographs can be added once the race has started.');
	const [viewHead, thumbHead] = await Promise.all([
		headObject(ticket.viewKey),
		headObject(ticket.thumbKey)
	]);
	if (!viewHead || !thumbHead) return reject('The upload did not arrive. Please try again.');
	if (viewHead.size === 0 || viewHead.size > MAX_VIEW_BYTES)
		return reject('The picture is too large. Choose a smaller one.');
	if (thumbHead.size === 0 || thumbHead.size > MAX_THUMB_BYTES)
		return reject('The picture is too large. Choose a smaller one.');
	const [viewFirst, thumbFirst] = await Promise.all([
		readStart(ticket.viewKey, 3),
		readStart(ticket.thumbKey, 3)
	]);
	if (!viewFirst || !thumbFirst || !looksLikeJpeg(viewFirst) || !looksLikeJpeg(thumbFirst))
		return reject('That file is not a picture the site can use. Choose a JPEG, PNG or WebP image.');

	const viewKey = newRacePhotoKey();
	const thumbKey = newRacePhotoKey();
	await copyObject(ticket.viewKey, viewKey);
	await copyObject(ticket.thumbKey, thumbKey);
	try {
		await db.transaction(async (tx) => {
			// The limit is checked again here, so two uploads started together cannot pass the ticket check and exceed it.
			const [have] = await tx
				.select({ n: count() })
				.from(racePhoto)
				.where(and(eq(racePhoto.raceId, raceId), eq(racePhoto.memberId, actor.memberId)));
			if ((have?.n ?? 0) >= MAX_PHOTOS_PER_MEMBER)
				throw new DomainError(
					`You have already added ${MAX_PHOTOS_PER_MEMBER} photographs to this race. Remove one to add another.`
				);
			await tx.insert(racePhoto).values({
				raceId,
				memberId: actor.memberId,
				viewKey,
				thumbKey,
				viewBytes: viewHead.size,
				thumbBytes: thumbHead.size
			});
			await tx.delete(racePhotoUpload).where(eq(racePhotoUpload.id, ticket.id));
			await writeAudit(
				{
					actorMemberId: actor.memberId,
					action: 'race.photo_added',
					targetType: 'race',
					targetId: raceId,
					ipAddress: actor.ip
				},
				tx
			);
		});
	} catch (e) {
		await tryDeleteObjects([viewKey, thumbKey, ticket.viewKey, ticket.thumbKey]);
		await db.delete(racePhotoUpload).where(eq(racePhotoUpload.id, ticket.id));
		throw e;
	}
	await tryDeleteObjects([ticket.viewKey, ticket.thumbKey]);
}

/** The owner removes their own picture; a manager (race.manage) may remove anyone's. */
export async function removeRacePhoto(
	db: Db,
	actor: RaceActorWithRights,
	raceId: string,
	photoId: string
): Promise<void> {
	if (!isUuid(raceId) || !isUuid(photoId)) throw new DomainError('That photograph was not found.');
	let keys: string[] = [];
	await db.transaction(async (tx) => {
		const [p] = await tx
			.select()
			.from(racePhoto)
			.where(and(eq(racePhoto.id, photoId), eq(racePhoto.raceId, raceId)))
			.limit(1);
		if (!p) throw new DomainError('That photograph was not found.');
		const owner = p.memberId === actor.memberId;
		if (!owner && !actor.canManage)
			throw new RaceForbidden(
				'Only the member who added a photograph, or a manager, can remove it.'
			);
		await tx.delete(racePhoto).where(eq(racePhoto.id, p.id));
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'race.photo_removed',
				targetType: 'race',
				targetId: raceId,
				detail: { by: owner ? 'owner' : 'manager' },
				ipAddress: actor.ip
			},
			tx
		);
		keys = [p.viewKey, p.thumbKey];
	});
	await tryDeleteObjects(keys);
}
