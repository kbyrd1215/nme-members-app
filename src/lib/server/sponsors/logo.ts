// Sponsor logos (Phase 9a): ticket -> direct upload of one PNG to R2 -> server verifies size and signature -> copied to the final
// key -> row updated. The same flow as photographs; the manager always comes from the session. Callers have checked sponsor.manage.
import { and, count, eq, gt, lt } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { contentImageUpload, sponsor } from '../db/identity-schema.js';
import { writeAudit } from '../audit.js';
import { DomainError } from '../members/errors.js';
import {
	isPendingKey,
	MAX_OPEN_TICKETS,
	newPendingKey,
	TICKET_LIFETIME_SECONDS
} from '../profiles/photo-rules.js';
import { tryDeleteObjects } from '../races/photos.js';
import { copyObject, headObject, presignPut, readStart, storageConfigured } from '../storage/r2.js';
import { LOGO_CONTENT_TYPE, LOGO_MAX_BYTES } from '../../sponsors/limits.js';
import { isUuid, looksLikePng } from './rules.js';

export type LogoActor = { memberId: string; ip: string | null };
export const newLogoKey = (): string => `sponsors/${crypto.randomUUID()}`;

async function exists(db: Pick<Db, 'select'>, id: string): Promise<boolean> {
	if (!isUuid(id)) return false;
	const [s] = await db.select({ id: sponsor.id }).from(sponsor).where(eq(sponsor.id, id)).limit(1);
	return !!s;
}

export async function issueLogoUpload(db: Db, actor: LogoActor, sponsorId: string) {
	if (!storageConfigured())
		throw new DomainError('File upload is not set up yet. Ask an administrator.');
	if (!(await exists(db, sponsorId))) throw new DomainError('That sponsor was not found.');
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
	const [ticket] = await db
		.insert(contentImageUpload)
		.values({
			targetType: 'sponsor',
			targetId: sponsorId,
			memberId: actor.memberId,
			viewKey,
			expiresAt: new Date(now.getTime() + TICKET_LIFETIME_SECONDS * 1000)
		})
		.returning({ id: contentImageUpload.id });
	return {
		ticketId: ticket.id,
		uploadUrl: await presignPut(viewKey, LOGO_CONTENT_TYPE, TICKET_LIFETIME_SECONDS),
		contentType: LOGO_CONTENT_TYPE
	};
}

export async function confirmLogo(
	db: Db,
	actor: LogoActor,
	sponsorId: string,
	ticketId: string
): Promise<void> {
	if (!isUuid(ticketId) || !isUuid(sponsorId))
		throw new DomainError('That upload is not valid. Choose the picture again.');
	const [ticket] = await db
		.select()
		.from(contentImageUpload)
		.where(
			and(
				eq(contentImageUpload.id, ticketId),
				eq(contentImageUpload.memberId, actor.memberId),
				eq(contentImageUpload.targetType, 'sponsor'),
				eq(contentImageUpload.targetId, sponsorId),
				gt(contentImageUpload.expiresAt, new Date())
			)
		)
		.limit(1);
	if (!ticket) throw new DomainError('That upload has expired. Choose the picture again.');
	if (!isPendingKey(ticket.viewKey))
		throw new DomainError('That upload is not valid. Choose the picture again.');

	const reject = async (message: string): Promise<never> => {
		await tryDeleteObjects([ticket.viewKey]);
		await db.delete(contentImageUpload).where(eq(contentImageUpload.id, ticket.id));
		throw new DomainError(message);
	};

	if (!(await exists(db, sponsorId))) return reject('That sponsor was not found.');
	const head = await headObject(ticket.viewKey);
	if (!head) return reject('The upload did not arrive. Please try again.');
	if (head.size === 0 || head.size > LOGO_MAX_BYTES)
		return reject('The logo is too large. Choose a smaller one.');
	const first = await readStart(ticket.viewKey, 8);
	if (!first || !looksLikePng(first))
		return reject('That file is not a picture the site can use. Choose a PNG, JPEG or WebP image.');

	const key = newLogoKey();
	await copyObject(ticket.viewKey, key);
	let old: string | null = null;
	try {
		await db.transaction(async (tx) => {
			const [s] = await tx
				.select({ logoKey: sponsor.logoKey })
				.from(sponsor)
				.where(eq(sponsor.id, sponsorId))
				.limit(1);
			if (!s) throw new DomainError('That sponsor was not found.');
			old = s.logoKey;
			await tx
				.update(sponsor)
				.set({ logoKey: key, logoBytes: head.size, updatedAt: new Date() })
				.where(eq(sponsor.id, sponsorId));
			await tx.delete(contentImageUpload).where(eq(contentImageUpload.id, ticket.id));
			await writeAudit(
				{
					actorMemberId: actor.memberId,
					action: 'sponsor.logo_set',
					targetType: 'sponsor',
					targetId: sponsorId,
					ipAddress: actor.ip
				},
				tx
			);
		});
	} catch (e) {
		await tryDeleteObjects([key, ticket.viewKey]);
		await db.delete(contentImageUpload).where(eq(contentImageUpload.id, ticket.id));
		throw e;
	}
	await tryDeleteObjects([ticket.viewKey, old]);
}
