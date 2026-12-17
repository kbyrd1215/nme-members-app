// What members may read about sponsors (Phase 9a). The ONLY code member pages use to read the sponsor table: it never returns a
// hidden sponsor, and never returns the private administrator field. A hidden or missing sponsor looks the same (null).
import { and, asc, eq } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { sponsor } from '../db/identity-schema.js';
import { VIEW_LIFETIME_SECONDS } from '../profiles/photo-rules.js';
import { presignGet, storageConfigured } from '../storage/r2.js';
import { cardText, isUuid } from './rules.js';

export type VisibleSponsor = {
	id: string;
	name: string;
	description: string;
	summary: string;
	websiteUrl: string | null;
	logoUrl: string | null;
};

async function signed(key: string | null): Promise<string | null> {
	if (!key || !storageConfigured()) return null;
	try {
		return await presignGet(key, VIEW_LIFETIME_SECONDS);
	} catch {
		return null;
	}
}

type Row = {
	id: string;
	name: string;
	description: string;
	websiteUrl: string | null;
	logoKey: string | null;
};
const shape = async (r: Row): Promise<VisibleSponsor> => ({
	id: r.id,
	name: r.name,
	description: r.description,
	summary: cardText(r.description),
	websiteUrl: r.websiteUrl,
	logoUrl: await signed(r.logoKey)
});

export async function listVisibleSponsors(db: Db): Promise<VisibleSponsor[]> {
	const rows = await db
		.select({
			id: sponsor.id,
			name: sponsor.name,
			description: sponsor.description,
			websiteUrl: sponsor.websiteUrl,
			logoKey: sponsor.logoKey
		})
		.from(sponsor)
		.where(eq(sponsor.hidden, false))
		.orderBy(asc(sponsor.position), asc(sponsor.id));
	return Promise.all(rows.map(shape));
}

export async function getVisibleSponsor(db: Db, id: string): Promise<VisibleSponsor | null> {
	if (!isUuid(id)) return null;
	const [r] = await db
		.select({
			id: sponsor.id,
			name: sponsor.name,
			description: sponsor.description,
			websiteUrl: sponsor.websiteUrl,
			logoKey: sponsor.logoKey
		})
		.from(sponsor)
		.where(and(eq(sponsor.id, id), eq(sponsor.hidden, false)))
		.limit(1);
	return r ? shape(r) : null;
}

/** For the administration screens only: a signed address for a sponsor's logo, hidden or not. */
export const adminLogoUrl = signed;
