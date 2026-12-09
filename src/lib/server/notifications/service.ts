// Notifications (Phase 4a). Callers have already checked the permission (admin side) or the sign-in (member side).
// A member's own state is only ever touched through their own member id, which callers take from the session.
import { and, asc, count, desc, eq, inArray, isNotNull, isNull, or, sql } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import {
	classification,
	member,
	memberRole,
	notification,
	notificationRecipient,
	role
} from '../db/identity-schema.js';
import { writeAudit } from '../audit.js';
import { DomainError } from '../members/errors.js';
import { displayName, type Viewer } from '../members/display.js';
import { NOTIFICATION_PAGE_SIZE, type InboxFilter, type ValidNotification } from './rules.js';

export type NotificationActor = { memberId: string; ip: string | null };
type AudienceInput = Pick<
	ValidNotification,
	'mode' | 'classificationIds' | 'roleIds' | 'memberIds'
>;

// ============================================================ audience
async function resolveAudience(
	db: Pick<Db, 'select'>,
	a: AudienceInput
): Promise<{ memberIds: string[]; summary: string }> {
	if (a.mode === 'all') {
		const rows = await db.select({ id: member.id }).from(member).where(eq(member.status, 'active'));
		return { memberIds: rows.map((r) => r.id), summary: 'All active members' };
	}
	if (a.mode === 'members') {
		const rows = a.memberIds.length
			? await db
					.select({ id: member.id })
					.from(member)
					.where(and(eq(member.status, 'active'), inArray(member.id, a.memberIds)))
			: [];
		return {
			memberIds: rows.map((r) => r.id),
			summary: `${rows.length} selected member${rows.length === 1 ? '' : 's'}`
		};
	}
	const classes = a.classificationIds.length
		? await db
				.select({ id: classification.id, name: classification.name })
				.from(classification)
				.where(
					and(inArray(classification.id, a.classificationIds), isNull(classification.retiredAt))
				)
		: [];
	const roles = a.roleIds.length
		? await db
				.select({ id: role.id, name: role.name })
				.from(role)
				.where(and(inArray(role.id, a.roleIds), isNull(role.retiredAt)))
		: [];
	if (classes.length + roles.length === 0) return { memberIds: [], summary: '' };
	const conditions = [];
	if (classes.length) {
		conditions.push(
			inArray(
				member.classificationId,
				classes.map((c) => c.id)
			)
		);
	}
	if (roles.length) {
		conditions.push(
			inArray(
				member.id,
				db
					.select({ id: memberRole.memberId })
					.from(memberRole)
					.where(
						inArray(
							memberRole.roleId,
							roles.map((r) => r.id)
						)
					)
			)
		);
	}
	const rows = await db
		.select({ id: member.id })
		.from(member)
		.where(and(eq(member.status, 'active'), or(...conditions)));
	const summary = [...classes.map((c) => c.name), ...roles.map((r) => `${r.name} (role)`)].join(
		', '
	);
	return {
		memberIds: rows.map((r) => r.id),
		summary: summary.length > 300 ? `${summary.slice(0, 297)}...` : summary
	};
}

/** What the confirmation screen shows: exactly how many people would receive it right now. */
export async function previewAudience(db: Db, a: AudienceInput) {
	const r = await resolveAudience(db, a);
	if (r.memberIds.length === 0)
		throw new DomainError('No active members match that audience. Choose different recipients.');
	return { count: r.memberIds.length, summary: r.summary };
}

export async function listAudienceOptions(db: Db) {
	const [classifications, roles, members] = await Promise.all([
		db
			.select({ id: classification.id, name: classification.name })
			.from(classification)
			.where(isNull(classification.retiredAt))
			.orderBy(asc(classification.sortOrder), asc(classification.name)),
		db
			.select({ id: role.id, name: role.name })
			.from(role)
			.where(isNull(role.retiredAt))
			.orderBy(asc(role.name)),
		// Anonymized members are left out of the individual picker (same rule as the directory); they still receive "all" and group notifications.
		db
			.select({ id: member.id, firstName: member.firstName, lastName: member.lastName })
			.from(member)
			.where(and(eq(member.status, 'active'), isNull(member.anonymizedAt)))
			.orderBy(asc(member.lastName), asc(member.firstName))
	]);
	return {
		classifications,
		roles,
		members: members.map((m) => ({ id: m.id, name: `${m.firstName} ${m.lastName}`.trim() }))
	};
}

// ============================================================ sending, editing, withdrawing
const CHUNK = 200;

export async function sendNotification(db: Db, actor: NotificationActor, input: ValidNotification) {
	return db.transaction(async (tx) => {
		const audience = await resolveAudience(tx, input);
		if (audience.memberIds.length === 0)
			throw new DomainError('No active members match that audience. Choose different recipients.');
		const [n] = await tx
			.insert(notification)
			.values({
				title: input.title,
				body: input.body,
				senderMemberId: actor.memberId,
				audienceMode: input.mode,
				audienceSummary: audience.summary
			})
			.returning({ id: notification.id });
		for (let i = 0; i < audience.memberIds.length; i += CHUNK) {
			await tx
				.insert(notificationRecipient)
				.values(
					audience.memberIds
						.slice(i, i + CHUNK)
						.map((memberId) => ({ notificationId: n.id, memberId }))
				);
		}
		// The audit row records who and how many, never the message text.
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'notification.sent',
				targetType: 'notification',
				targetId: n.id,
				detail: { mode: input.mode, recipients: audience.memberIds.length },
				ipAddress: actor.ip
			},
			tx
		);
		return { id: n.id, count: audience.memberIds.length };
	});
}

export async function editNotification(
	db: Db,
	actor: NotificationActor,
	id: string,
	input: { title: string; body: string }
) {
	await db.transaction(async (tx) => {
		const [cur] = await tx.select().from(notification).where(eq(notification.id, id)).limit(1);
		if (!cur) throw new DomainError('That notification was not found.');
		if (cur.withdrawnAt) throw new DomainError('A withdrawn notification cannot be edited.');
		const fields: string[] = [];
		if (cur.title !== input.title) fields.push('title');
		if (cur.body !== input.body) fields.push('message');
		if (fields.length === 0) return;
		await tx
			.update(notification)
			.set({ title: input.title, body: input.body, editedAt: new Date() })
			.where(eq(notification.id, id));
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'notification.edited',
				targetType: 'notification',
				targetId: id,
				detail: { fields },
				ipAddress: actor.ip
			},
			tx
		);
	});
}

export async function withdrawNotification(db: Db, actor: NotificationActor, id: string) {
	await db.transaction(async (tx) => {
		const [cur] = await tx
			.select({ id: notification.id, withdrawnAt: notification.withdrawnAt })
			.from(notification)
			.where(eq(notification.id, id))
			.limit(1);
		if (!cur) throw new DomainError('That notification was not found.');
		if (cur.withdrawnAt) return;
		await tx
			.update(notification)
			.set({ withdrawnAt: new Date(), withdrawnBy: actor.memberId })
			.where(eq(notification.id, id));
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'notification.withdrawn',
				targetType: 'notification',
				targetId: id,
				ipAddress: actor.ip
			},
			tx
		);
	});
}

// ============================================================ administrator views (counts only, never who has read)
const recipientCount = sql<number>`(select count(*) from ${notificationRecipient} r where r.notification_id = ${notification.id})::int`;
const readCount = sql<number>`(select count(*) from ${notificationRecipient} r where r.notification_id = ${notification.id} and r.read_at is not null)::int`;

const sentColumns = {
	id: notification.id,
	title: notification.title,
	body: notification.body,
	audienceSummary: notification.audienceSummary,
	sourceLabel: notification.sourceLabel,
	createdAt: notification.createdAt,
	editedAt: notification.editedAt,
	withdrawnAt: notification.withdrawnAt,
	senderId: member.id,
	senderFirst: member.firstName,
	senderLast: member.lastName,
	senderAnonymizedAt: member.anonymizedAt,
	recipients: recipientCount,
	read: readCount
};

function senderOf(
	r: {
		senderId: string | null;
		senderFirst: string | null;
		senderLast: string | null;
		senderAnonymizedAt: Date | null;
		sourceLabel: string | null;
	},
	viewer: Viewer
): string {
	if (r.sourceLabel) return r.sourceLabel;
	if (!r.senderId || r.senderFirst === null || r.senderLast === null) return 'Unknown sender';
	return displayName(
		{
			id: r.senderId,
			firstName: r.senderFirst,
			lastName: r.senderLast,
			anonymizedAt: r.senderAnonymizedAt
		},
		viewer
	);
}

function toSent(r: Awaited<ReturnType<typeof querySent>>[number], viewer: Viewer) {
	return {
		id: r.id,
		title: r.title,
		body: r.body,
		audienceSummary: r.audienceSummary,
		createdAt: r.createdAt,
		editedAt: r.editedAt,
		withdrawnAt: r.withdrawnAt,
		sender: senderOf(r, viewer),
		recipients: r.recipients,
		read: r.read
	};
}

function querySent(db: Db) {
	return db
		.select(sentColumns)
		.from(notification)
		.leftJoin(member, eq(member.id, notification.senderMemberId));
}

export async function listSent(db: Db, viewer: Viewer, page: number) {
	const [{ total }] = await db.select({ total: count() }).from(notification);
	const pages = Math.max(1, Math.ceil(total / NOTIFICATION_PAGE_SIZE));
	const p = Math.min(page, pages);
	const rows = await querySent(db)
		.orderBy(desc(notification.createdAt))
		.limit(NOTIFICATION_PAGE_SIZE)
		.offset((p - 1) * NOTIFICATION_PAGE_SIZE);
	return { rows: rows.map((r) => toSent(r, viewer)), total, page: p, pages };
}

export async function getSent(db: Db, viewer: Viewer, id: string) {
	const [r] = await querySent(db).where(eq(notification.id, id)).limit(1);
	return r ? toSent(r, viewer) : null;
}

// ============================================================ member views
export async function unreadCount(db: Db, memberId: string): Promise<number> {
	const [r] = await db
		.select({ n: count() })
		.from(notificationRecipient)
		.innerJoin(notification, eq(notification.id, notificationRecipient.notificationId))
		.where(
			and(
				eq(notificationRecipient.memberId, memberId),
				isNull(notificationRecipient.readAt),
				isNull(notification.withdrawnAt)
			)
		);
	return r?.n ?? 0;
}

export async function listForMember(
	db: Db,
	viewer: NonNullable<Viewer>,
	opts: { filter: InboxFilter; page: number; pageSize?: number }
) {
	const size = opts.pageSize ?? NOTIFICATION_PAGE_SIZE;
	const where = and(
		eq(notificationRecipient.memberId, viewer.memberId),
		isNull(notification.withdrawnAt),
		opts.filter === 'unread'
			? isNull(notificationRecipient.readAt)
			: opts.filter === 'read'
				? isNotNull(notificationRecipient.readAt)
				: undefined
	);
	const [{ total }] = await db
		.select({ total: count() })
		.from(notificationRecipient)
		.innerJoin(notification, eq(notification.id, notificationRecipient.notificationId))
		.where(where);
	const pages = Math.max(1, Math.ceil(total / size));
	const page = Math.min(opts.page, pages);
	const rows = await db
		.select({
			id: notification.id,
			title: notification.title,
			body: notification.body,
			sourceLabel: notification.sourceLabel,
			createdAt: notification.createdAt,
			editedAt: notification.editedAt,
			readAt: notificationRecipient.readAt,
			senderId: member.id,
			senderFirst: member.firstName,
			senderLast: member.lastName,
			senderAnonymizedAt: member.anonymizedAt
		})
		.from(notificationRecipient)
		.innerJoin(notification, eq(notification.id, notificationRecipient.notificationId))
		.leftJoin(member, eq(member.id, notification.senderMemberId))
		.where(where)
		.orderBy(desc(notification.createdAt))
		.limit(size)
		.offset((page - 1) * size);
	return {
		items: rows.map((r) => ({
			id: r.id,
			title: r.title,
			body: r.body,
			createdAt: r.createdAt,
			editedAt: r.editedAt,
			read: r.readAt !== null,
			sender: senderOf(r, viewer)
		})),
		total,
		page,
		pages
	};
}

/** Marks one of the signed-in member's own notifications read or unread. Another member's row can never match. */
export async function setRead(db: Db, memberId: string, notificationId: string, read: boolean) {
	await db
		.update(notificationRecipient)
		.set({ readAt: read ? new Date() : null })
		.where(
			and(
				eq(notificationRecipient.memberId, memberId),
				eq(notificationRecipient.notificationId, notificationId)
			)
		);
}

export async function markAllRead(db: Db, memberId: string) {
	await db
		.update(notificationRecipient)
		.set({ readAt: new Date() })
		.where(and(eq(notificationRecipient.memberId, memberId), isNull(notificationRecipient.readAt)));
}
