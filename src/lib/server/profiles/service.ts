// Member-facing profile data and the directory. Callers have already checked the section or sign-in (layer two).
// What another member may see is decided only by visibleFields() (visibility.ts); nothing here builds a view by hand.
import { and, asc, count, eq, ilike, isNull, or, sql } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { user as userTable } from '../db/auth-schema.js';
import {
	classification,
	member,
	memberProfile,
	type SocialLink,
	type Visibility
} from '../db/identity-schema.js';
import { writeAudit } from '../audit.js';
import { DomainError } from '../members/errors.js';
import { DIRECTORY_PAGE_SIZE, escapeLike, type DirectoryQuery } from './directory-rules.js';
import {
	formatJoinMonth,
	hasMailingAddress,
	validateAddress,
	validatePhone,
	validateSocialLinks,
	type AddressInput
} from './validation.js';
import { signedPhotoUrl } from './photos.js';
import { DEFAULT_SETTINGS, visibleFields, type Settings } from './visibility.js';

export type ProfileActor = { memberId: string; ip: string | null };

type ProfileRow = typeof memberProfile.$inferSelect;

const EMPTY_PROFILE = {
	phone: null,
	addressLine1: null,
	addressLine2: null,
	city: null,
	region: null,
	postalCode: null,
	socialLinks: [] as SocialLink[],
	photoKey: null as string | null,
	photoUpdatedAt: null as Date | null,
	setupDismissedAt: null as Date | null,
	...DEFAULT_SETTINGS,
	optInEmail: false,
	optInPhone: false,
	optInMail: false,
	optInEmailAt: null,
	optInPhoneAt: null,
	optInMailAt: null
};
export type ProfileData = Omit<ProfileRow, 'memberId' | 'updatedAt'>;

async function loadProfile(db: Db, memberId: string): Promise<ProfileData> {
	const [row] = await db
		.select()
		.from(memberProfile)
		.where(eq(memberProfile.memberId, memberId))
		.limit(1);
	return row ?? EMPTY_PROFILE;
}

const settingsOf = (p: ProfileData): Settings => ({
	showEmail: p.showEmail,
	showPhone: p.showPhone,
	showAddress: p.showAddress,
	showSocial: p.showSocial
});

// ============================================================ own profile
export async function getOwnProfile(db: Db, memberId: string) {
	const [m] = await db
		.select({
			id: member.id,
			firstName: member.firstName,
			lastName: member.lastName,
			joinedOn: member.joinedOn,
			email: userTable.email,
			classificationName: classification.name
		})
		.from(member)
		.innerJoin(userTable, eq(member.userId, userTable.id))
		.innerJoin(classification, eq(member.classificationId, classification.id))
		.where(eq(member.id, memberId))
		.limit(1);
	if (!m) return null;
	return { ...m, profile: await loadProfile(db, memberId) };
}

async function upsertProfile(
	tx: Pick<Db, 'insert'>,
	memberId: string,
	values: Partial<typeof memberProfile.$inferInsert>
) {
	await tx
		.insert(memberProfile)
		.values({ memberId, ...values })
		.onConflictDoUpdate({
			target: memberProfile.memberId,
			set: { ...values, updatedAt: new Date() }
		});
}

export type DetailsInput = {
	phone: string;
	address: AddressInput;
	links: { label: string; url: string }[];
};

export async function saveDetails(db: Db, actor: ProfileActor, input: DetailsInput) {
	const phone = validatePhone(input.phone);
	if (!phone.ok) throw new DomainError(phone.error);
	const address = validateAddress(input.address);
	if (!address.ok) throw new DomainError(address.error);
	const links = validateSocialLinks(input.links);
	if (!links.ok) throw new DomainError(links.error);

	const cur = await loadProfile(db, actor.memberId);
	const next = {
		phone: phone.value,
		addressLine1: address.value.line1,
		addressLine2: address.value.line2,
		city: address.value.city,
		region: address.value.region,
		postalCode: address.value.postalCode,
		socialLinks: links.value
	};
	const changed: string[] = [];
	if (cur.phone !== next.phone) changed.push('phone');
	if (
		cur.addressLine1 !== next.addressLine1 ||
		cur.addressLine2 !== next.addressLine2 ||
		cur.city !== next.city ||
		cur.region !== next.region ||
		cur.postalCode !== next.postalCode
	)
		changed.push('mailing_address');
	if (JSON.stringify(cur.socialLinks) !== JSON.stringify(next.socialLinks))
		changed.push('social_links');
	if (changed.length === 0) return;

	// Consent to be contacted at a number or address that no longer exists is withdrawn automatically.
	const now = new Date();
	const withdrawn: string[] = [];
	const extra: Partial<typeof memberProfile.$inferInsert> = {};
	if (next.phone === null && cur.optInPhone) {
		extra.optInPhone = false;
		extra.optInPhoneAt = now;
		withdrawn.push('phone');
	}
	if (!hasMailingAddress({ line1: next.addressLine1, city: next.city }) && cur.optInMail) {
		extra.optInMail = false;
		extra.optInMailAt = now;
		withdrawn.push('mail');
	}
	await db.transaction(async (tx) => {
		await upsertProfile(tx, actor.memberId, { ...next, ...extra });
		// Field names only: the audit log must not become a second copy of phone numbers and addresses.
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'profile.updated',
				targetType: 'member',
				targetId: actor.memberId,
				detail: { changed, optInsWithdrawn: withdrawn },
				ipAddress: actor.ip
			},
			tx
		);
	});
}

export async function saveVisibility(db: Db, actor: ProfileActor, wanted: Settings) {
	const cur = settingsOf(await loadProfile(db, actor.memberId));
	const diff: Record<string, { from: Visibility; to: Visibility }> = {};
	for (const k of Object.keys(wanted) as (keyof Settings)[])
		if (cur[k] !== wanted[k]) diff[k] = { from: cur[k], to: wanted[k] };
	if (Object.keys(diff).length === 0) return;
	await db.transaction(async (tx) => {
		await upsertProfile(tx, actor.memberId, wanted);
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'profile.privacy_changed',
				targetType: 'member',
				targetId: actor.memberId,
				detail: { changes: diff },
				ipAddress: actor.ip
			},
			tx
		);
	});
}

export type OptIns = { email: boolean; phone: boolean; mail: boolean };

/** Only the member can call this (the route passes their own id). Turning a flag on needs something to contact. */
export async function saveOptIns(db: Db, actor: ProfileActor, wanted: OptIns) {
	const cur = await loadProfile(db, actor.memberId);
	if (wanted.phone && !cur.phone)
		throw new DomainError('Add a phone number before you opt in to phone contact.');
	if (wanted.mail && !hasMailingAddress({ line1: cur.addressLine1, city: cur.city }))
		throw new DomainError('Add a mailing address (street and city) before you opt in to mail.');
	const now = new Date();
	const set: Partial<typeof memberProfile.$inferInsert> = {};
	const diff: Record<string, { from: boolean; to: boolean }> = {};
	if (wanted.email !== cur.optInEmail) {
		set.optInEmail = wanted.email;
		set.optInEmailAt = now;
		diff.email = { from: cur.optInEmail, to: wanted.email };
	}
	if (wanted.phone !== cur.optInPhone) {
		set.optInPhone = wanted.phone;
		set.optInPhoneAt = now;
		diff.phone = { from: cur.optInPhone, to: wanted.phone };
	}
	if (wanted.mail !== cur.optInMail) {
		set.optInMail = wanted.mail;
		set.optInMailAt = now;
		diff.mail = { from: cur.optInMail, to: wanted.mail };
	}
	if (Object.keys(diff).length === 0) return;
	await db.transaction(async (tx) => {
		await upsertProfile(tx, actor.memberId, set);
		await writeAudit(
			{
				actorMemberId: actor.memberId,
				action: 'profile.contact_opt_in_changed',
				targetType: 'member',
				targetId: actor.memberId,
				detail: { changes: diff },
				ipAddress: actor.ip
			},
			tx
		);
	});
}

// ============================================================ other members' profiles
type Viewer = { memberId: string };

type CardRow = {
	id: string;
	firstName: string;
	lastName: string;
	status: 'invited' | 'active' | 'deactivated';
	anonymizedAt: Date | null;
	joinedOn: string | null;
	email: string;
	classificationName: string;
	profile: ProfileData;
};

export type PublicCard = {
	id: string;
	firstName: string;
	lastName: string;
	classificationName: string;
	joinedOn: string | null;
	/** “March 2019”, or null when no join date is recorded. */
	joinedLabel: string | null;
	self: boolean;
	email: string | null;
	phone: string | null;
	address: string[] | null;
	social: SocialLink[] | null;
	/** A signed, one-hour address for the photograph, or null (initials are shown). Never the storage key. */
	photoUrl: string | null;
};

type UnsignedCard = Omit<PublicCard, 'photoUrl'> & { photoKey: string | null };

async function signCards(cards: UnsignedCard[]): Promise<PublicCard[]> {
	return Promise.all(
		cards.map(async ({ photoKey, ...rest }) => ({
			...rest,
			photoUrl: await signedPhotoUrl(photoKey)
		}))
	);
}

/** The only function that turns stored data into something another member sees. Returns null when they may not see this member. */
function toCard(viewer: Viewer, r: CardRow): UnsignedCard | null {
	const v = visibleFields(viewer, {
		memberId: r.id,
		status: r.status,
		anonymized: r.anonymizedAt !== null,
		settings: settingsOf(r.profile)
	});
	if (!v) return null;
	const p = r.profile;
	const addr = [
		p.addressLine1,
		p.addressLine2,
		[p.city, p.region].filter(Boolean).join(', '),
		p.postalCode
	].filter((x): x is string => !!x);
	return {
		id: r.id,
		firstName: r.firstName,
		lastName: r.lastName,
		classificationName: r.classificationName,
		joinedOn: r.joinedOn,
		joinedLabel: formatJoinMonth(r.joinedOn),
		self: v.self,
		email: v.email ? r.email : null,
		phone: v.phone ? p.phone : null,
		address: v.address && addr.length ? addr : null,
		social: v.social && p.socialLinks.length ? p.socialLinks : null,
		// The photograph is part of the always-visible basics (REQ-PROFILE-007), so it is shown whenever the member is shown.
		photoKey: p.photoKey
	};
}

const cardColumns = {
	id: member.id,
	firstName: member.firstName,
	lastName: member.lastName,
	status: member.status,
	anonymizedAt: member.anonymizedAt,
	joinedOn: member.joinedOn,
	email: userTable.email,
	classificationName: classification.name,
	p: memberProfile
};

function rowToCard(r: {
	id: string;
	firstName: string;
	lastName: string;
	status: 'invited' | 'active' | 'deactivated';
	anonymizedAt: Date | null;
	joinedOn: string | null;
	email: string;
	classificationName: string;
	p: ProfileRow | null;
}): CardRow {
	return { ...r, profile: r.p ?? EMPTY_PROFILE };
}

export async function getMemberCard(
	db: Db,
	viewer: Viewer,
	targetId: string
): Promise<PublicCard | null> {
	const [r] = await db
		.select(cardColumns)
		.from(member)
		.innerJoin(userTable, eq(member.userId, userTable.id))
		.innerJoin(classification, eq(member.classificationId, classification.id))
		.leftJoin(memberProfile, eq(memberProfile.memberId, member.id))
		.where(eq(member.id, targetId))
		.limit(1);
	const card = r ? toCard(viewer, rowToCard(r)) : null;
	return card ? (await signCards([card]))[0] : null;
}

export async function listDirectoryClassifications(db: Db) {
	return db
		.select({ key: classification.key, name: classification.name })
		.from(classification)
		.where(isNull(classification.retiredAt))
		.orderBy(asc(classification.sortOrder));
}

export async function listDirectory(db: Db, viewer: Viewer, q: DirectoryQuery) {
	const conds = [eq(member.status, 'active'), isNull(member.anonymizedAt)];
	if (q.q) {
		const like = `%${escapeLike(q.q)}%`;
		// Names only. Never email, phone, address or links: a search must not reveal private fields.
		conds.push(
			or(
				ilike(member.firstName, like),
				ilike(member.lastName, like),
				sql`(${member.firstName} || ' ' || ${member.lastName}) ILIKE ${like}`
			)!
		);
	}
	if (q.classification) conds.push(eq(classification.key, q.classification));
	const where = and(...conds);

	const [t] = await db
		.select({ n: count() })
		.from(member)
		.innerJoin(classification, eq(member.classificationId, classification.id))
		.where(where);
	const total = t?.n ?? 0;
	const pages = Math.max(1, Math.ceil(total / DIRECTORY_PAGE_SIZE));
	const page = Math.min(q.page, pages);
	const rows = await db
		.select(cardColumns)
		.from(member)
		.innerJoin(userTable, eq(member.userId, userTable.id))
		.innerJoin(classification, eq(member.classificationId, classification.id))
		.leftJoin(memberProfile, eq(memberProfile.memberId, member.id))
		.where(where)
		.orderBy(asc(member.lastName), asc(member.firstName), asc(member.id))
		.limit(DIRECTORY_PAGE_SIZE)
		.offset((page - 1) * DIRECTORY_PAGE_SIZE);
	const cards = await signCards(
		rows.map((r) => toCard(viewer, rowToCard(r))).filter((c): c is UnsignedCard => c !== null)
	);
	return { cards, total, page, pages };
}

// ============================================================ administrators (member.view_private_contact)
/** Everything the member stored, including fields they keep private. The route must hold member.view_private_contact. */
export async function getAdminContact(db: Db, memberId: string) {
	const p = await loadProfile(db, memberId);
	return {
		phone: p.phone,
		address: [
			p.addressLine1,
			p.addressLine2,
			[p.city, p.region].filter(Boolean).join(', '),
			p.postalCode
		].filter((x): x is string => !!x),
		social: p.socialLinks,
		visibility: settingsOf(p),
		optIns: {
			email: { on: p.optInEmail, at: p.optInEmailAt?.toISOString() ?? null },
			phone: { on: p.optInPhone, at: p.optInPhoneAt?.toISOString() ?? null },
			mail: { on: p.optInMail, at: p.optInMailAt?.toISOString() ?? null }
		}
	};
}
