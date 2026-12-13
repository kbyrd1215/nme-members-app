// THE ONLY way member-facing pages read documents (Phase 6b). Everything a member can list, open or download comes through here:
// Club Documents, the two Board pages, the dashboard and the three download routes.
//
// A member sees a document when ALL of these hold:
//   1. they can open the section for its kind (Club Documents / Board minutes / Financial statements);
//   2. it is published (drafts are visible only in Administration);
//   3. for a general document, it is open to everyone or limited to a classification that includes the member's.
// Managers get no extra view here: they use Administration. A document the member may not see behaves as "not found".
// Nothing outside this file and the administration service may query the document tables.
import { and, count, desc, asc, eq, ilike, inArray, isNotNull, sql } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { document } from '../db/identity-schema.js';
import { escapeLike } from '../profiles/directory-rules.js';
import { presignGet, storageConfigured } from '../storage/r2.js';
import { DOWNLOAD_LIFETIME_SECONDS, contentDisposition } from '../../documents/files.js';
import { SECTION_FOR_KIND, type DocKind } from '../../documents/kinds.js';
import { canViewInBrowser } from '../../documents/present.js';
import { isUuid } from '../events/rules.js';

export type DocViewer = { memberId: string; sections: ReadonlySet<string> };

/** The kinds, out of those asked for, whose section the viewer can open. */
export function kindsOpenTo(viewer: DocViewer, kinds: readonly DocKind[]): DocKind[] {
	return kinds.filter((k) => viewer.sections.has(SECTION_FOR_KIND[k]));
}

// The table name is written out on purpose: in a query on one table Drizzle leaves it off column references, and inside a
// sub-query an unqualified "id" would mean the sub-query's own table (the 6a list bug).
function visibleCondition(viewer: DocViewer, kinds: DocKind[]) {
	return and(
		inArray(document.kind, kinds),
		isNotNull(document.publishedAt),
		sql`(
			document.kind <> 'general'
			or not exists (select 1 from document_classification dc where dc.document_id = document.id)
			or exists (
				select 1 from document_classification dc2
				join member m on m.classification_id = dc2.classification_id
				where dc2.document_id = document.id and m.id = ${viewer.memberId}
			)
		)`
	);
}

const currentOf = (column: string) =>
	sql.raw(
		`(select v.${column} from document_version v where v.document_id = document.id order by v.version desc limit 1)`
	);

const columns = {
	id: document.id,
	kind: document.kind,
	title: document.title,
	documentDate: document.documentDate,
	description: document.description,
	fileName: sql<string>`${currentOf('file_name')}`,
	contentType: sql<string>`${currentOf('content_type')}`,
	size: sql<number>`${currentOf('size_bytes')}`
};

type Row = {
	id: string;
	kind: DocKind;
	title: string;
	documentDate: string;
	description: string | null;
	fileName: string;
	contentType: string;
	size: number;
};

function shape(r: Row) {
	return {
		id: r.id,
		kind: r.kind,
		title: r.title,
		documentDate: r.documentDate,
		description: r.description,
		fileName: r.fileName,
		size: Number(r.size),
		canView: canViewInBrowser(r.contentType)
	};
}

export type VisibleDocument = ReturnType<typeof shape>;

export type ListOptions = { q?: string; limit?: number };

/** Published documents of the given kinds that the viewer may see, newest date first. A kind whose section the viewer cannot open is skipped. */
export async function listVisibleDocuments(
	db: Db,
	viewer: DocViewer,
	kinds: readonly DocKind[],
	opts: ListOptions = {}
): Promise<{ rows: VisibleDocument[]; total: number }> {
	const open = kindsOpenTo(viewer, kinds);
	if (open.length === 0) return { rows: [], total: 0 };
	const q = (opts.q ?? '').trim();
	const where = and(
		visibleCondition(viewer, open),
		q ? ilike(document.title, `%${escapeLike(q)}%`) : undefined
	);
	const [[t], rows] = await Promise.all([
		db.select({ n: count() }).from(document).where(where),
		db
			.select(columns)
			.from(document)
			.where(where)
			.orderBy(desc(document.documentDate), asc(document.title), asc(document.id))
			.limit(opts.limit ?? 200)
	]);
	return { rows: rows.map(shape), total: t?.n ?? 0 };
}

/** The bylaws, when published and the viewer holds Club Documents; null otherwise. */
export async function getVisibleBylaws(db: Db, viewer: DocViewer): Promise<VisibleDocument | null> {
	const { rows } = await listVisibleDocuments(db, viewer, ['bylaws'], { limit: 1 });
	return rows[0] ?? null;
}

/** A signed, 60-second download address for the CURRENT version, or null when the document does not exist or may not be seen. */
export async function visibleDownload(
	db: Db,
	viewer: DocViewer,
	kinds: readonly DocKind[],
	id: string,
	inline: boolean
): Promise<{ address: string; kind: DocKind; version: number } | null> {
	const open = kindsOpenTo(viewer, [...kinds]);
	if (!isUuid(id) || open.length === 0 || !storageConfigured()) return null;
	const [r] = await db
		.select({
			kind: document.kind,
			version: sql<number>`${currentOf('version')}`,
			key: sql<string>`${currentOf('object_key')}`,
			fileName: sql<string>`${currentOf('file_name')}`,
			contentType: sql<string>`${currentOf('content_type')}`
		})
		.from(document)
		.where(and(eq(document.id, id), visibleCondition(viewer, open)))
		.limit(1);
	if (!r) return null;
	const address = await presignGet(r.key, DOWNLOAD_LIFETIME_SECONDS, {
		contentDisposition: contentDisposition(r.fileName, inline && canViewInBrowser(r.contentType)),
		contentType: r.contentType
	});
	return { address, kind: r.kind, version: Number(r.version) };
}

/** Builds the viewer from the signed-in member. Sections come from the database on every request. */
export function docViewer(a: { memberId: string; sections: ReadonlySet<string> }): DocViewer {
	return { memberId: a.memberId, sections: a.sections };
}
