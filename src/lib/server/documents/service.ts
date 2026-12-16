// Club documents, administration side (Phase 6a): the upload workflow, listing, editing, publishing and deleting.
// Callers have already checked the manage permission for the document's kind; every function here that takes a kind
// or a document also takes the kinds the caller may manage and never goes beyond them.
import {
	and,
	asc,
	count,
	desc,
	eq,
	gt,
	ilike,
	inArray,
	isNotNull,
	isNull,
	lt,
	max,
	sql
} from 'drizzle-orm';
import type { Db } from '../db/client.js';
import {
	classification,
	document,
	documentClassification,
	documentUpload,
	documentVersion,
	member,
	racePhoto
} from '../db/identity-schema.js';
import { writeAudit } from '../audit.js';
import { DomainError } from '../members/errors.js';
import { displayName } from '../members/display.js';
import { escapeLike } from '../profiles/directory-rules.js';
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
	MAX_DOCUMENT_BYTES,
	SIGNATURE_BYTES,
	DOWNLOAD_LIFETIME_SECONDS,
	contentDisposition,
	extensionOf,
	signatureMatches
} from '../../documents/files.js';
import type { DocKind } from '../../documents/kinds.js';
import {
	MAX_OPEN_TICKETS,
	TICKET_LIFETIME_SECONDS,
	DOC_PAGE_SIZE,
	newDocumentKey,
	newPendingDocumentKey,
	validateDocument,
	validateUploadRequest,
	type DocStatusFilter,
	type ValidDocument
} from './rules.js';
import { isUuid } from '../events/rules.js';

export type DocActor = { memberId: string; ip: string | null };

export { manageableKinds } from '../../documents/kinds.js';

/** Best effort: a failed cleanup leaves an unreferenced file, never a broken record. */
async function tryDelete(key: string | null | undefined) {
	if (!key) return;
	try {
		await deleteObject(key);
	} catch {
		/* the lifecycle rule or a later cleanup removes it */
	}
}

// ============================================================ uploads
export type TicketRequest = {
	kind: string;
	fileName: string;
	size: number;
	documentId: string | null;
};

/** Which kind a ticket request is for (for a replacement, the document's own kind), so the caller can check that permission first. */
export async function kindForRequest(
	db: Db,
	kind: string,
	documentId: string | null
): Promise<DocKind | null> {
	if (documentId) {
		if (!isUuid(documentId)) return null;
		const [d] = await db
			.select({ kind: document.kind })
			.from(document)
			.where(eq(document.id, documentId))
			.limit(1);
		return d?.kind ?? null;
	}
	const v = validateUploadRequest({ kind, fileName: 'x.pdf', size: 1 });
	return v.ok ? v.value.kind : null;
}

export async function issueTicket(db: Db, actor: DocActor, req: TicketRequest) {
	if (!storageConfigured())
		throw new DomainError('File upload is not set up yet. Ask an administrator.');
	const kind = await kindForRequest(db, req.kind, req.documentId);
	if (!kind) throw new DomainError('That document was not found.');
	const v = validateUploadRequest({ kind, fileName: req.fileName, size: req.size });
	if (!v.ok) throw new DomainError(v.message);
	const now = new Date();
	await db
		.delete(documentUpload)
		.where(and(eq(documentUpload.memberId, actor.memberId), lt(documentUpload.expiresAt, now)));
	const [open] = await db
		.select({ n: count() })
		.from(documentUpload)
		.where(and(eq(documentUpload.memberId, actor.memberId), gt(documentUpload.expiresAt, now)));
	if ((open?.n ?? 0) >= MAX_OPEN_TICKETS)
		throw new DomainError('Too many uploads in progress. Wait a few minutes and try again.');
	const key = newPendingDocumentKey();
	const [ticket] = await db
		.insert(documentUpload)
		.values({
			memberId: actor.memberId,
			kind,
			documentId: req.documentId,
			objectKey: key,
			fileName: v.value.fileName,
			contentType: v.value.contentType,
			sizeBytes: v.value.size,
			expiresAt: new Date(now.getTime() + TICKET_LIFETIME_SECONDS * 1000)
		})
		.returning({ id: documentUpload.id });
	const uploadUrl = await presignPut(key, v.value.contentType, TICKET_LIFETIME_SECONDS);
	return { ticketId: ticket.id, uploadUrl, contentType: v.value.contentType };
}

/** The kind of a signed-in member's open ticket, so the caller can check that permission before confirming. */
export async function ticketKind(
	db: Db,
	memberId: string,
	ticketId: string
): Promise<DocKind | null> {
	if (!isUuid(ticketId)) return null;
	const [t] = await db
		.select({ kind: documentUpload.kind })
		.from(documentUpload)
		.where(
			and(
				eq(documentUpload.id, ticketId),
				eq(documentUpload.memberId, memberId),
				gt(documentUpload.expiresAt, new Date())
			)
		)
		.limit(1);
	return t?.kind ?? null;
}

export type ConfirmFields = {
	title: string;
	documentDate: string;
	description: string;
	restricted: boolean;
	classificationIds: string[];
};

/**
 * Step 2: checks the real file in storage (size and first bytes), then creates the document (version 1) or the next
 * version. Field errors are reported before anything is touched, so the person can correct them and confirm again.
 */
export async function confirmUpload(
	db: Db,
	actor: DocActor,
	ticketId: string,
	fields: ConfirmFields | null
): Promise<{ documentId: string }> {
	if (!isUuid(ticketId)) throw new DomainError('That upload is not valid. Choose the file again.');
	const [ticket] = await db
		.select()
		.from(documentUpload)
		.where(
			and(
				eq(documentUpload.id, ticketId),
				eq(documentUpload.memberId, actor.memberId),
				gt(documentUpload.expiresAt, new Date())
			)
		)
		.limit(1);
	if (!ticket) throw new DomainError('That upload has expired. Choose the file again.');

	let valid: ValidDocument | null = null;
	if (!ticket.documentId) {
		if (!fields) throw new DomainError('Fill in the title and date.');
		const v = validateDocument({ kind: ticket.kind, ...fields });
		if (!v.ok) throw new DomainError(v.message);
		valid = v.value;
		if (valid.kind === 'bylaws') {
			const [exists] = await db
				.select({ id: document.id })
				.from(document)
				.where(eq(document.kind, 'bylaws'))
				.limit(1);
			if (exists)
				throw new DomainError(
					'The bylaws already exist. Open them and use “Replace file” instead.'
				);
		}
		if (valid.classificationIds.length) {
			const found = await db
				.select({ id: classification.id })
				.from(classification)
				.where(
					and(inArray(classification.id, valid.classificationIds), isNull(classification.retiredAt))
				);
			if (found.length !== valid.classificationIds.length)
				throw new DomainError('Choose classifications from the list shown.');
		}
	}

	const reject = async (message: string): Promise<never> => {
		await tryDelete(ticket.objectKey);
		await db.delete(documentUpload).where(eq(documentUpload.id, ticket.id));
		throw new DomainError(message);
	};

	const head = await headObject(ticket.objectKey);
	if (!head) return reject('The upload did not arrive. Please try again.');
	if (head.size === 0 || head.size > MAX_DOCUMENT_BYTES || head.size !== ticket.sizeBytes)
		return reject(
			'The file was not the size it was announced to be, or is over 25 MB. Please try again.'
		);
	const first = await readStart(ticket.objectKey, SIGNATURE_BYTES);
	if (!first || !signatureMatches(extensionOf(ticket.fileName), first))
		return reject('That file does not look like a real PDF, Word or Excel file.');

	const finalKey = newDocumentKey();
	await copyObject(ticket.objectKey, finalKey);
	try {
		const documentId = await db.transaction(async (tx) => {
			let id = ticket.documentId;
			let version = 1;
			if (id) {
				const [d] = await tx
					.select({ kind: document.kind })
					.from(document)
					.where(eq(document.id, id))
					.limit(1);
				if (!d || d.kind !== ticket.kind) throw new DomainError('That document was not found.');
				const [m] = await tx
					.select({ v: max(documentVersion.version) })
					.from(documentVersion)
					.where(eq(documentVersion.documentId, id));
				version = (m?.v ?? 0) + 1;
				await tx.update(document).set({ updatedAt: new Date() }).where(eq(document.id, id));
			} else if (valid) {
				const [row] = await tx
					.insert(document)
					.values({
						kind: valid.kind,
						title: valid.title,
						documentDate: valid.documentDate,
						description: valid.description,
						createdBy: actor.memberId
					})
					.returning({ id: document.id });
				id = row.id;
				if (valid.classificationIds.length)
					await tx.insert(documentClassification).values(
						valid.classificationIds.map((classificationId) => ({
							documentId: row.id,
							classificationId
						}))
					);
			}
			if (!id) throw new DomainError('That document was not found.');
			await tx.insert(documentVersion).values({
				documentId: id,
				version,
				objectKey: finalKey,
				fileName: ticket.fileName,
				contentType: ticket.contentType,
				sizeBytes: head.size,
				uploadedBy: actor.memberId
			});
			await tx.delete(documentUpload).where(eq(documentUpload.id, ticket.id));
			await writeAudit(
				{
					actorMemberId: actor.memberId,
					action: version === 1 ? 'document.created' : 'document.version_added',
					targetType: 'document',
					targetId: id,
					detail: { kind: ticket.kind, version },
					ipAddress: actor.ip
				},
				tx
			);
			return id;
		});
		await tryDelete(ticket.objectKey);
		return { documentId };
	} catch (e) {
		await tryDelete(finalKey);
		throw e;
	}
}

// ============================================================ lists and details
export type AdminFilters = {
	q: string;
	kind: DocKind | '';
	status: DocStatusFilter;
	from: string;
	to: string;
	page: number;
};

// Written out as plain SQL on purpose: in a query on a single table Drizzle leaves the table name off column references,
// and inside a sub-query an unqualified "id" would then mean the sub-query's own table (that returned 0 for every row).
const currentVersion = sql<number>`(select max(v.version) from document_version v where v.document_id = document.id)`;

export async function listDocumentsAdmin(db: Db, kinds: readonly DocKind[], f: AdminFilters) {
	if (kinds.length === 0) return { rows: [], total: 0, page: 1, pages: 1 };
	const wanted = f.kind && kinds.includes(f.kind) ? [f.kind] : [...kinds];
	const where = and(
		inArray(document.kind, wanted),
		f.q.trim() ? ilike(document.title, `%${escapeLike(f.q.trim())}%`) : undefined,
		f.status === 'draft'
			? isNull(document.publishedAt)
			: f.status === 'published'
				? isNotNull(document.publishedAt)
				: undefined,
		f.from ? sql`${document.documentDate} >= ${f.from}` : undefined,
		f.to ? sql`${document.documentDate} <= ${f.to}` : undefined
	);
	const [{ total }] = await db.select({ total: count() }).from(document).where(where);
	const pages = Math.max(1, Math.ceil(total / DOC_PAGE_SIZE));
	const page = Math.min(f.page, pages);
	const rows = await db
		.select({
			id: document.id,
			kind: document.kind,
			title: document.title,
			documentDate: document.documentDate,
			published: sql<boolean>`${document.publishedAt} is not null`,
			version: currentVersion,
			size: sql<number>`(select v.size_bytes from document_version v where v.document_id = document.id order by v.version desc limit 1)`,
			fileName: sql<string>`(select v.file_name from document_version v where v.document_id = document.id order by v.version desc limit 1)`
		})
		.from(document)
		.where(where)
		.orderBy(desc(document.documentDate), asc(document.title))
		.limit(DOC_PAGE_SIZE)
		.offset((page - 1) * DOC_PAGE_SIZE);
	return { rows, total, page, pages };
}

/** Stored bytes: document files plus race photographs (viewing copy and thumbnail). Table names are written out on purpose. */
export async function storageUsed(
	db: Db
): Promise<{ bytes: number; files: number; photos: number }> {
	const [r] = await db
		.select({
			bytes: sql<number>`coalesce(sum(${documentVersion.sizeBytes}), 0)::bigint`,
			files: count()
		})
		.from(documentVersion);
	const [p] = await db
		.select({
			bytes: sql<number>`coalesce(sum(view_bytes + thumb_bytes), 0)::bigint`,
			photos: sql<number>`count(*)::int`
		})
		.from(racePhoto);
	return {
		bytes: Number(r?.bytes ?? 0) + Number(p?.bytes ?? 0),
		files: r?.files ?? 0,
		photos: Number(p?.photos ?? 0)
	};
}

/** One document with its versions, or null when it does not exist or is a kind the caller may not manage. */
export async function getDocumentAdmin(
	db: Db,
	kinds: readonly DocKind[],
	id: string,
	viewer: { memberId: string; isAdmin: boolean }
) {
	if (!isUuid(id) || kinds.length === 0) return null;
	const [d] = await db
		.select()
		.from(document)
		.where(and(eq(document.id, id), inArray(document.kind, [...kinds])))
		.limit(1);
	if (!d) return null;
	const [versions, limits] = await Promise.all([
		db
			.select({
				version: documentVersion.version,
				fileName: documentVersion.fileName,
				contentType: documentVersion.contentType,
				sizeBytes: documentVersion.sizeBytes,
				uploadedAt: documentVersion.uploadedAt,
				uploaderId: member.id,
				firstName: member.firstName,
				lastName: member.lastName,
				anonymizedAt: member.anonymizedAt
			})
			.from(documentVersion)
			.leftJoin(member, eq(member.id, documentVersion.uploadedBy))
			.where(eq(documentVersion.documentId, id))
			.orderBy(desc(documentVersion.version)),
		db
			.select({ id: documentClassification.classificationId })
			.from(documentClassification)
			.where(eq(documentClassification.documentId, id))
	]);
	return {
		id: d.id,
		kind: d.kind,
		title: d.title,
		documentDate: d.documentDate,
		description: d.description,
		published: d.publishedAt !== null,
		classificationIds: limits.map((l) => l.id),
		versions: versions.map((v) => ({
			version: v.version,
			fileName: v.fileName,
			contentType: v.contentType,
			sizeBytes: v.sizeBytes,
			uploadedAt: v.uploadedAt,
			uploader: v.uploaderId
				? displayName(
						{
							id: v.uploaderId,
							firstName: v.firstName ?? '',
							lastName: v.lastName ?? '',
							anonymizedAt: v.anonymizedAt
						},
						viewer
					)
				: 'Unknown'
		}))
	};
}

export async function listClassificationOptions(db: Db) {
	return db
		.select({ id: classification.id, name: classification.name })
		.from(classification)
		.where(isNull(classification.retiredAt))
		.orderBy(asc(classification.sortOrder), asc(classification.name));
}

// ============================================================ changes
export async function editDocument(
	db: Db,
	actor: DocActor,
	kinds: readonly DocKind[],
	id: string,
	v: ValidDocument
) {
	await db.transaction(async (tx) => {
		const [cur] = await tx
			.select()
			.from(document)
			.where(and(eq(document.id, id), inArray(document.kind, [...kinds])))
			.limit(1);
		if (!cur) throw new DomainError('That document was not found.');
		if (cur.kind !== v.kind) throw new DomainError('The kind of a document cannot be changed.');
		if (v.classificationIds.length) {
			const found = await tx
				.select({ id: classification.id })
				.from(classification)
				.where(
					and(inArray(classification.id, v.classificationIds), isNull(classification.retiredAt))
				);
			if (found.length !== v.classificationIds.length)
				throw new DomainError('Choose classifications from the list shown.');
		}
		const before = (
			await tx
				.select({ c: documentClassification.classificationId })
				.from(documentClassification)
				.where(eq(documentClassification.documentId, id))
		)
			.map((r) => r.c)
			.sort();
		const after = [...v.classificationIds].sort();
		const fields: string[] = [];
		if (cur.title !== v.title) fields.push('title');
		if (cur.documentDate !== v.documentDate) fields.push('date');
		if ((cur.description ?? null) !== v.description) fields.push('description');
		if (before.join() !== after.join()) fields.push('visibility');
		if (fields.length === 0) return;
		await tx
			.update(document)
			.set({
				title: v.title,
				documentDate: v.documentDate,
				description: v.description,
				updatedAt: new Date()
			})
			.where(eq(document.id, id));
		if (fields.includes('visibility')) {
			await tx.delete(documentClassification).where(eq(documentClassification.documentId, id));
			if (after.length)
				await tx
					.insert(documentClassification)
					.values(after.map((classificationId) => ({ documentId: id, classificationId })));
		}
		// Field names only, never the text (a title can itself be sensitive).
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'document.edited',
				targetType: 'document',
				targetId: id,
				detail: { fields },
				ipAddress: actor.ip
			},
			tx
		);
	});
}

export async function setDocumentPublished(
	db: Db,
	actor: DocActor,
	kinds: readonly DocKind[],
	id: string,
	published: boolean
) {
	await db.transaction(async (tx) => {
		const updated = await tx
			.update(document)
			.set({ publishedAt: published ? new Date() : null, updatedAt: new Date() })
			.where(
				and(
					eq(document.id, id),
					inArray(document.kind, [...kinds]),
					published ? isNull(document.publishedAt) : isNotNull(document.publishedAt)
				)
			)
			.returning({ id: document.id });
		if (updated.length === 0) {
			const [exists] = await tx
				.select({ id: document.id })
				.from(document)
				.where(and(eq(document.id, id), inArray(document.kind, [...kinds])))
				.limit(1);
			if (!exists) throw new DomainError('That document was not found.');
			return; // already in the requested state
		}
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: published ? 'document.published' : 'document.unpublished',
				targetType: 'document',
				targetId: id,
				ipAddress: actor.ip
			},
			tx
		);
	});
}

/** Permanent: removes the record, every version and the stored files. The audit row keeps only the version count. */
export async function deleteDocument(
	db: Db,
	actor: DocActor,
	kinds: readonly DocKind[],
	id: string
) {
	const keys = await db.transaction(async (tx) => {
		const [d] = await tx
			.select({ id: document.id, kind: document.kind })
			.from(document)
			.where(and(eq(document.id, id), inArray(document.kind, [...kinds])))
			.limit(1);
		if (!d) throw new DomainError('That document was not found.');
		const versions = await tx
			.select({ key: documentVersion.objectKey })
			.from(documentVersion)
			.where(eq(documentVersion.documentId, id));
		await tx.delete(document).where(eq(document.id, id));
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'document.deleted',
				targetType: 'document',
				targetId: id,
				detail: { kind: d.kind, versions: versions.length },
				ipAddress: actor.ip
			},
			tx
		);
		return versions.map((v) => v.key);
	});
	for (const key of keys) await tryDelete(key);
}

/** A signed download address for one version, for managers of that kind. The file name and type come from the record. */
export async function adminDownloadAddress(
	db: Db,
	kinds: readonly DocKind[],
	id: string,
	version: number
): Promise<string | null> {
	if (
		!isUuid(id) ||
		!Number.isInteger(version) ||
		version < 1 ||
		kinds.length === 0 ||
		!storageConfigured()
	)
		return null;
	const [v] = await db
		.select({
			key: documentVersion.objectKey,
			fileName: documentVersion.fileName,
			contentType: documentVersion.contentType
		})
		.from(documentVersion)
		.innerJoin(document, eq(document.id, documentVersion.documentId))
		.where(
			and(
				eq(documentVersion.documentId, id),
				eq(documentVersion.version, version),
				inArray(document.kind, [...kinds])
			)
		)
		.limit(1);
	if (!v) return null;
	return presignGet(v.key, DOWNLOAD_LIFETIME_SECONDS, {
		contentDisposition: contentDisposition(v.fileName, false),
		contentType: v.contentType
	});
}

/** Restricted kinds (minutes, financial statements) record who downloaded which version; ids only, never titles or file names. */
export async function auditDownload(
	db: Db,
	actor: DocActor,
	kind: DocKind,
	id: string,
	version: number
) {
	if (kind !== 'minutes' && kind !== 'financial') return;
	await writeAudit(
		{
			actorMemberId: actor.memberId,
			action: 'document.downloaded',
			targetType: 'document',
			targetId: id,
			detail: { kind, version },
			ipAddress: actor.ip
		},
		db
	);
}
