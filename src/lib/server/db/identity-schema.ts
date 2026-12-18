import { sql } from 'drizzle-orm';
import {
	bigserial,
	boolean,
	date,
	index,
	integer,
	jsonb,
	pgTable,
	primaryKey,
	text,
	time,
	timestamp,
	uniqueIndex,
	uuid
} from 'drizzle-orm/pg-core';
import { user } from './auth-schema.js';

// Phase 1 tables: who members are, and what they may do.
// Better Auth owns user, session, account, verification and twoFactor (see auth-schema.ts).
// The email address lives only in user.email.

export type MemberStatus = 'invited' | 'active' | 'deactivated';

/** General Member, Board Member. Never mixed up with roles: a classification says what a person is. */
export const classification = pgTable('classification', {
	id: uuid('id').primaryKey().defaultRandom(),
	key: text('key').notNull().unique(), // 'general_member'
	name: text('name').notNull(),
	description: text('description').notNull().default(''),
	requires2fa: boolean('requires_2fa').notNull().default(false),
	sortOrder: integer('sort_order').notNull().default(0),
	/** The two seeded classifications: the code refers to their keys, so they cannot be retired. */
	isSystem: boolean('is_system').notNull().default(false),
	/** Retired classifications cannot be assigned. Only possible when no member holds it. */
	retiredAt: timestamp('retired_at', { withTimezone: true })
});

/** System Administrator, User Administrator, ... A role says what a person may do. */
export const role = pgTable('role', {
	id: uuid('id').primaryKey().defaultRandom(),
	key: text('key').notNull().unique(), // 'system_administrator'
	name: text('name').notNull(),
	description: text('description').notNull().default(''),
	requires2fa: boolean('requires_2fa').notNull().default(false),
	/** The six seeded roles cannot be retired. */
	isSystem: boolean('is_system').notNull().default(false),
	retiredAt: timestamp('retired_at', { withTimezone: true })
});

export const permission = pgTable('permission', {
	key: text('key').primaryKey(), // 'member.create'
	description: text('description').notNull()
});

export const rolePermission = pgTable(
	'role_permission',
	{
		roleId: uuid('role_id')
			.notNull()
			.references(() => role.id, { onDelete: 'cascade' }),
		permissionKey: text('permission_key')
			.notNull()
			.references(() => permission.key, { onDelete: 'cascade' })
	},
	(t) => [primaryKey({ columns: [t.roleId, t.permissionKey] })]
);

export const member = pgTable(
	'member',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		userId: text('user_id')
			.notNull()
			.unique()
			.references(() => user.id, { onDelete: 'restrict' }),
		firstName: text('first_name').notNull(),
		lastName: text('last_name').notNull(),
		classificationId: uuid('classification_id')
			.notNull()
			.references(() => classification.id),
		status: text('status').$type<MemberStatus>().notNull().default('invited'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		createdBy: uuid('created_by'),
		activatedAt: timestamp('activated_at', { withTimezone: true }),
		deactivatedAt: timestamp('deactivated_at', { withTimezone: true }),
		anonymizedAt: timestamp('anonymized_at', { withTimezone: true }),
		anonymizedBy: uuid('anonymized_by'),
		/** The date the person became a club member (not the date they were added to the application). Entered by an administrator. */
		joinedOn: date('joined_on')
	},
	(t) => [index('member_status_idx').on(t.status)]
);

export const memberRole = pgTable(
	'member_role',
	{
		memberId: uuid('member_id')
			.notNull()
			.references(() => member.id, { onDelete: 'cascade' }),
		roleId: uuid('role_id')
			.notNull()
			.references(() => role.id, { onDelete: 'restrict' }),
		grantedAt: timestamp('granted_at', { withTimezone: true }).notNull().defaultNow(),
		grantedBy: uuid('granted_by')
	},
	(t) => [primaryKey({ columns: [t.memberId, t.roleId] })]
);

/** Only the SHA-256 hash of the link token is stored, so a database leak cannot activate accounts. */
export const accountInvitation = pgTable(
	'account_invitation',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		memberId: uuid('member_id')
			.notNull()
			.references(() => member.id, { onDelete: 'cascade' }),
		tokenHash: text('token_hash').notNull(),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		usedAt: timestamp('used_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		createdBy: uuid('created_by')
	},
	(t) => [
		uniqueIndex('account_invitation_token_hash_idx').on(t.tokenHash),
		index('account_invitation_member_idx').on(t.memberId)
	]
);

/**
 * Counters for sign-in lockout and reset-request limits. They live in the database, not in memory,
 * because serverless instances do not share memory.
 * kind: 'login_account' | 'login_ip' | 'reset_email' | 'reset_ip'
 */
export const securityEvent = pgTable(
	'security_event',
	{
		id: bigserial('id', { mode: 'number' }).primaryKey(),
		kind: text('kind').notNull(),
		key: text('key').notNull(), // lower-case email or IP address
		at: timestamp('at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('security_event_lookup_idx').on(t.kind, t.key, t.at)]
);

/** Major areas of the application, defined in code (authz/seed-data.ts) and seeded. Administrators tick them; they do not create them. */
export const section = pgTable('section', {
	key: text('key').primaryKey(), // 'financial_statements'
	name: text('name').notNull(),
	sortOrder: integer('sort_order').notNull()
});

/** Which sections a classification may open. A section that is not listed is closed (deny by default). */
export const classificationSection = pgTable(
	'classification_section',
	{
		classificationId: uuid('classification_id')
			.notNull()
			.references(() => classification.id, { onDelete: 'cascade' }),
		sectionKey: text('section_key')
			.notNull()
			.references(() => section.key, { onDelete: 'cascade' })
	},
	(t) => [primaryKey({ columns: [t.classificationId, t.sectionKey] })]
);

/** An "exception": one section opened for one member, with a reason, regardless of classification (BR-010). */
export const memberSectionGrant = pgTable(
	'member_section_grant',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		memberId: uuid('member_id')
			.notNull()
			.references(() => member.id, { onDelete: 'cascade' }),
		sectionKey: text('section_key')
			.notNull()
			.references(() => section.key, { onDelete: 'cascade' }),
		reason: text('reason').notNull(),
		grantedBy: uuid('granted_by').notNull(),
		grantedAt: timestamp('granted_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [uniqueIndex('member_section_grant_unique_idx').on(t.memberId, t.sectionKey)]
);

export type Visibility = 'members' | 'private';
export type SocialLink = { label: string; url: string };

/** What a member may edit about themselves, and who may see it. A missing row means: nothing filled in, everything private, no opt-ins. */
export const memberProfile = pgTable('member_profile', {
	memberId: uuid('member_id')
		.primaryKey()
		.references(() => member.id, { onDelete: 'cascade' }),
	phone: text('phone'),
	addressLine1: text('address_line1'),
	addressLine2: text('address_line2'),
	city: text('city'),
	region: text('region'),
	postalCode: text('postal_code'),
	socialLinks: jsonb('social_links').$type<SocialLink[]>().notNull().default([]),
	/** Random object key of the current photograph in the private bucket (3b). Null = no photo, initials are shown. */
	photoKey: text('photo_key'),
	photoUpdatedAt: timestamp('photo_updated_at', { withTimezone: true }),
	/** Set when the member dismisses the dashboard's "Set up your profile" card (Phase 4b). */
	setupDismissedAt: timestamp('setup_dismissed_at', { withTimezone: true }),
	showEmail: text('show_email').$type<Visibility>().notNull().default('private'),
	showPhone: text('show_phone').$type<Visibility>().notNull().default('private'),
	showAddress: text('show_address').$type<Visibility>().notNull().default('private'),
	showSocial: text('show_social').$type<Visibility>().notNull().default('private'),
	// Consent to be contacted by the club in future (REQ-PROFILE-012). Separate from visibility. Default off.
	optInEmail: boolean('opt_in_email').notNull().default(false),
	optInPhone: boolean('opt_in_phone').notNull().default(false),
	optInMail: boolean('opt_in_mail').notNull().default(false),
	optInEmailAt: timestamp('opt_in_email_at', { withTimezone: true }),
	optInPhoneAt: timestamp('opt_in_phone_at', { withTimezone: true }),
	optInMailAt: timestamp('opt_in_mail_at', { withTimezone: true }),
	updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
});

/** An issued upload ticket: the member may put one file at object_key until expires_at. Confirmed or expired tickets are deleted. */
export const photoUpload = pgTable('photo_upload', {
	id: uuid('id').primaryKey().defaultRandom(),
	memberId: uuid('member_id')
		.notNull()
		.references(() => member.id, { onDelete: 'cascade' }),
	objectKey: text('object_key').notNull().unique(),
	contentType: text('content_type').notNull(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	expiresAt: timestamp('expires_at', { withTimezone: true }).notNull()
});

export type AudienceMode = 'all' | 'groups' | 'members';

/** One announcement written by an authorized person (Phase 4a). Rows are never deleted by the application; withdrawing hides them. */
export const notification = pgTable('notification', {
	id: uuid('id').primaryKey().defaultRandom(),
	title: text('title').notNull(),
	body: text('body').notNull(),
	senderMemberId: uuid('sender_member_id').references(() => member.id, { onDelete: 'set null' }),
	/** For notifications created by the system or on behalf of a group (for example "NME Board"); the sender is then not shown. */
	sourceLabel: text('source_label'),
	audienceMode: text('audience_mode').$type<AudienceMode>().notNull(),
	/** Text made at send time, so it stays true if a classification or role is renamed later. */
	audienceSummary: text('audience_summary').notNull(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	editedAt: timestamp('edited_at', { withTimezone: true }),
	withdrawnAt: timestamp('withdrawn_at', { withTimezone: true }),
	withdrawnBy: uuid('withdrawn_by')
});

/** One row per recipient, fixed when the notification is sent. read_at is the recipient's own state. */
export const notificationRecipient = pgTable(
	'notification_recipient',
	{
		notificationId: uuid('notification_id')
			.notNull()
			.references(() => notification.id, { onDelete: 'cascade' }),
		memberId: uuid('member_id')
			.notNull()
			.references(() => member.id, { onDelete: 'cascade' }),
		readAt: timestamp('read_at', { withTimezone: true })
	},
	(t) => [
		primaryKey({ columns: [t.notificationId, t.memberId] }),
		index('notification_recipient_member_idx').on(t.memberId, t.readAt)
	]
);

/** Inspirational or humorous quotes for the dashboard (Phase 4b). Disposable content: deleting is permanent. */
export const quote = pgTable('quote', {
	id: uuid('id').primaryKey().defaultRandom(),
	text: text('text').notNull(),
	author: text('author'),
	active: boolean('active').notNull().default(true),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
	createdBy: uuid('created_by')
});

// ---- Phase 5: calendar, events and RSVPs.
// Dates and clock times are stored exactly as typed (all events are in Central Time); no time zone is stored.

/** Group Run, Race, ... A type is retired, never deleted. No rows in event_type_classification means visible to every classification. */
export const eventType = pgTable('event_type', {
	id: uuid('id').primaryKey().defaultRandom(),
	/** Code name for the seeded types; generated for types an administrator adds. */
	key: text('key').notNull().unique(),
	name: text('name').notNull(),
	shortLabel: text('short_label').notNull().unique(),
	/** A key from the fixed colour palette (events/rules.ts). */
	color: text('color').notNull(),
	sortOrder: integer('sort_order').notNull().default(0),
	retiredAt: timestamp('retired_at', { withTimezone: true })
});

/** Restricts an event type to the listed classifications. Absent rows mean everyone may see events of that type. */
export const eventTypeClassification = pgTable(
	'event_type_classification',
	{
		eventTypeId: uuid('event_type_id')
			.notNull()
			.references(() => eventType.id, { onDelete: 'cascade' }),
		classificationId: uuid('classification_id')
			.notNull()
			.references(() => classification.id, { onDelete: 'cascade' })
	},
	(t) => [primaryKey({ columns: [t.eventTypeId, t.classificationId] })]
);

export const event = pgTable(
	'event',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		title: text('title').notNull(),
		eventTypeId: uuid('event_type_id')
			.notNull()
			.references(() => eventType.id),
		startsOn: date('starts_on').notNull(),
		/** Null means an all-day event. */
		startTime: time('start_time'),
		endsOn: date('ends_on'),
		endTime: time('end_time'),
		location: text('location'),
		organizer: text('organizer'),
		description: text('description'),
		extraInfo: text('extra_info'),
		websiteUrl: text('website_url'),
		rsvpEnabled: boolean('rsvp_enabled').notNull().default(false),
		/** Null means a draft. Members never see drafts. */
		publishedAt: timestamp('published_at', { withTimezone: true }),
		createdBy: uuid('created_by'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		index('event_starts_on_idx').on(t.startsOn),
		index('event_published_at_idx').on(t.publishedAt)
	]
);

export type RsvpResponse = 'going' | 'maybe' | 'not_going';

export const eventRsvp = pgTable(
	'event_rsvp',
	{
		eventId: uuid('event_id')
			.notNull()
			.references(() => event.id, { onDelete: 'cascade' }),
		memberId: uuid('member_id')
			.notNull()
			.references(() => member.id, { onDelete: 'cascade' }),
		response: text('response').$type<RsvpResponse>().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		primaryKey({ columns: [t.eventId, t.memberId] }),
		index('event_rsvp_member_idx').on(t.memberId)
	]
);

export type DocumentKind = 'bylaws' | 'general' | 'minutes' | 'financial';

/** Club documents (Phase 6). Bylaws, general documents, board minutes and financial statements are stored once, here. */
export const document = pgTable(
	'document',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		kind: text('kind').$type<DocumentKind>().notNull(),
		title: text('title').notNull(),
		/** Meeting date (minutes), reporting period end date (financial), or the document's own date. */
		documentDate: date('document_date').notNull(),
		description: text('description'),
		/** Null means a draft. Members never see drafts. */
		publishedAt: timestamp('published_at', { withTimezone: true }),
		createdBy: uuid('created_by'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		index('document_kind_date_idx').on(t.kind, t.documentDate),
		index('document_published_at_idx').on(t.publishedAt),
		// Only one bylaws record may exist; a new file is a new version of it.
		uniqueIndex('document_one_bylaws_idx')
			.on(t.kind)
			.where(sql`kind = 'bylaws'`)
	]
);

/** One stored file. The highest version number of a document is the current one. */
export const documentVersion = pgTable(
	'document_version',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		documentId: uuid('document_id')
			.notNull()
			.references(() => document.id, { onDelete: 'cascade' }),
		version: integer('version').notNull(),
		objectKey: text('object_key').notNull().unique(),
		fileName: text('file_name').notNull(),
		contentType: text('content_type').notNull(),
		sizeBytes: integer('size_bytes').notNull(),
		uploadedBy: uuid('uploaded_by'),
		uploadedAt: timestamp('uploaded_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [uniqueIndex('document_version_unique_idx').on(t.documentId, t.version)]
);

/** General documents only: no rows means visible to everyone who holds the Club Documents section. */
export const documentClassification = pgTable(
	'document_classification',
	{
		documentId: uuid('document_id')
			.notNull()
			.references(() => document.id, { onDelete: 'cascade' }),
		classificationId: uuid('classification_id')
			.notNull()
			.references(() => classification.id, { onDelete: 'cascade' })
	},
	(t) => [primaryKey({ columns: [t.documentId, t.classificationId] })]
);

/** An upload in progress: the browser has a signed address for pending/<random> and has not yet confirmed. */
export const documentUpload = pgTable('document_upload', {
	id: uuid('id').primaryKey().defaultRandom(),
	memberId: uuid('member_id')
		.notNull()
		.references(() => member.id, { onDelete: 'cascade' }),
	kind: text('kind').$type<DocumentKind>().notNull(),
	/** Set when the upload is a new version of an existing document. */
	documentId: uuid('document_id').references(() => document.id, { onDelete: 'cascade' }),
	objectKey: text('object_key').notNull().unique(),
	fileName: text('file_name').notNull(),
	contentType: text('content_type').notNull(),
	sizeBytes: integer('size_bytes').notNull(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	expiresAt: timestamp('expires_at', { withTimezone: true }).notNull()
});

// ---- Phase 7: races, race history and race photographs.

/** Road, Trail, ... A race type is retired, never deleted. Not limited by classification: every member sees every race. */
export const raceType = pgTable('race_type', {
	id: uuid('id').primaryKey().defaultRandom(),
	/** Code name for the seeded types; generated for types an administrator adds. */
	key: text('key').notNull().unique(),
	name: text('name').notNull(),
	shortLabel: text('short_label').notNull().unique(),
	/** A key from the fixed colour palette (the same one the event types use). */
	color: text('color').notNull(),
	sortOrder: integer('sort_order').notNull().default(0),
	retiredAt: timestamp('retired_at', { withTimezone: true }),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});

/** One real race. Members join it with an entry (race_entry). Upcoming or Completed comes from the first day, never from a column. */
export const race = pgTable(
	'race',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		name: text('name').notNull(),
		raceTypeId: uuid('race_type_id')
			.notNull()
			.references(() => raceType.id),
		startsOn: date('starts_on').notNull(),
		endsOn: date('ends_on'),
		location: text('location'),
		websiteUrl: text('website_url'),
		createdBy: uuid('created_by')
			.notNull()
			.references(() => member.id),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		index('race_starts_on_idx').on(t.startsOn),
		index('race_type_idx').on(t.raceTypeId),
		index('race_name_lower_idx').on(sql`lower(${t.name})`)
	]
);

/** A member's own record for a race: what they plan to run, then their result. One per member per race. */
export const raceEntry = pgTable(
	'race_entry',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		raceId: uuid('race_id')
			.notNull()
			.references(() => race.id, { onDelete: 'cascade' }),
		memberId: uuid('member_id')
			.notNull()
			.references(() => member.id),
		distance: text('distance'),
		finishSeconds: integer('finish_seconds'),
		result: text('result'),
		comments: text('comments'),
		/** Null when the member added themselves; otherwise the manager who added or last changed the entry for them. */
		addedBy: uuid('added_by').references(() => member.id),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		uniqueIndex('race_entry_race_member_idx').on(t.raceId, t.memberId),
		index('race_entry_member_idx').on(t.memberId)
	]
);

/** One photograph on a completed race: a viewing copy and a thumbnail, both private objects in the bucket. */
export const racePhoto = pgTable(
	'race_photo',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		raceId: uuid('race_id')
			.notNull()
			.references(() => race.id, { onDelete: 'cascade' }),
		memberId: uuid('member_id')
			.notNull()
			.references(() => member.id),
		viewKey: text('view_key').notNull().unique(),
		thumbKey: text('thumb_key').notNull().unique(),
		viewBytes: integer('view_bytes').notNull(),
		thumbBytes: integer('thumb_bytes').notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		index('race_photo_race_idx').on(t.raceId, t.createdAt),
		index('race_photo_member_idx').on(t.memberId, t.raceId)
	]
);

/** An upload in progress: two pending objects the browser may fill until expires_at. Confirmed or expired tickets are deleted. */
export const racePhotoUpload = pgTable('race_photo_upload', {
	id: uuid('id').primaryKey().defaultRandom(),
	memberId: uuid('member_id')
		.notNull()
		.references(() => member.id, { onDelete: 'cascade' }),
	raceId: uuid('race_id')
		.notNull()
		.references(() => race.id, { onDelete: 'cascade' }),
	viewKey: text('view_key').notNull().unique(),
	thumbKey: text('thumb_key').notNull().unique(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	expiresAt: timestamp('expires_at', { withTimezone: true }).notNull()
});

// ---- Phase 8: discussion forum.

/** A forum category. Viewing is deny-by-default: view_all, or a listed classification, or a listed role (REQ-FORUM-017). */
export const forumCategory = pgTable(
	'forum_category',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		/** Code name for the starter categories; generated for ones an administrator adds. */
		key: text('key').notNull().unique(),
		name: text('name').notNull(),
		description: text('description'),
		/** True means every member who can open the forum may view the category. Off by default. */
		viewAll: boolean('view_all').notNull().default(false),
		sortOrder: integer('sort_order').notNull().default(0),
		retiredAt: timestamp('retired_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('forum_category_sort_idx').on(t.sortOrder)]
);

/** Classifications that may view a category. */
export const forumCategoryClassification = pgTable(
	'forum_category_classification',
	{
		categoryId: uuid('category_id')
			.notNull()
			.references(() => forumCategory.id, { onDelete: 'cascade' }),
		classificationId: uuid('classification_id')
			.notNull()
			.references(() => classification.id, { onDelete: 'cascade' })
	},
	(t) => [primaryKey({ columns: [t.categoryId, t.classificationId] })]
);

export type ForumRoleKind = 'view' | 'start' | 'moderate';

/** Roles that may view, start discussions in, or moderate a category. */
export const forumCategoryRole = pgTable(
	'forum_category_role',
	{
		categoryId: uuid('category_id')
			.notNull()
			.references(() => forumCategory.id, { onDelete: 'cascade' }),
		roleId: uuid('role_id')
			.notNull()
			.references(() => role.id, { onDelete: 'cascade' }),
		kind: text('kind').$type<ForumRoleKind>().notNull()
	},
	(t) => [primaryKey({ columns: [t.categoryId, t.roleId, t.kind] })]
);

/** One discussion. The counters are kept in step with the posts inside the same transaction. */
export const forumTopic = pgTable(
	'forum_topic',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		categoryId: uuid('category_id')
			.notNull()
			.references(() => forumCategory.id),
		title: text('title').notNull(),
		createdBy: uuid('created_by')
			.notNull()
			.references(() => member.id),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		/** Posts that are not removed, including the opening post. */
		postCount: integer('post_count').notNull().default(1),
		lastPostAt: timestamp('last_post_at', { withTimezone: true }).notNull().defaultNow(),
		lastPostBy: uuid('last_post_by')
			.notNull()
			.references(() => member.id),
		/** Set by a moderator (Phase 8c). Members never see a removed topic. */
		removedAt: timestamp('removed_at', { withTimezone: true }),
		removedBy: uuid('removed_by')
	},
	(t) => [
		index('forum_topic_category_idx').on(t.categoryId, t.lastPostAt),
		index('forum_topic_created_by_idx').on(t.createdBy)
	]
);

/** One post. The opening post of a topic has is_opening set. */
export const forumPost = pgTable(
	'forum_post',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		topicId: uuid('topic_id')
			.notNull()
			.references(() => forumTopic.id, { onDelete: 'cascade' }),
		memberId: uuid('member_id')
			.notNull()
			.references(() => member.id),
		body: text('body').notNull(),
		isOpening: boolean('is_opening').notNull().default(false),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		editedAt: timestamp('edited_at', { withTimezone: true }),
		editedByModerator: boolean('edited_by_moderator').notNull().default(false),
		/** Set by a moderator (Phase 8c); the text is kept so it can be restored. */
		removedAt: timestamp('removed_at', { withTimezone: true }),
		removedBy: uuid('removed_by')
	},
	(t) => [
		index('forum_post_topic_idx').on(t.topicId, t.createdAt),
		index('forum_post_member_idx').on(t.memberId)
	]
);

// ---- Phase 9: club sponsors (9a). Articles are added in 9b.
export const sponsor = pgTable(
	'sponsor',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		name: text('name').notNull(),
		description: text('description').notNull().default(''),
		websiteUrl: text('website_url'),
		logoKey: text('logo_key').unique(),
		logoBytes: integer('logo_bytes'),
		/** Seen only by people who manage sponsors, never by members. */
		notes: text('notes'),
		/** 1, 2, 3 ... in display order. Moving renumbers every sponsor in one transaction. */
		position: integer('position').notNull(),
		hidden: boolean('hidden').notNull().default(false),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('sponsor_position_idx').on(t.position)]
);

/** One open upload of a picture for a sponsor logo (9a) or an article photograph (9c). The files wait under pending/ until confirmed. */
export const contentImageUpload = pgTable('content_image_upload', {
	id: uuid('id').primaryKey().defaultRandom(),
	targetType: text('target_type').notNull(),
	targetId: uuid('target_id').notNull(),
	memberId: uuid('member_id')
		.notNull()
		.references(() => member.id, { onDelete: 'cascade' }),
	viewKey: text('view_key').notNull().unique(),
	thumbKey: text('thumb_key').unique(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	expiresAt: timestamp('expires_at', { withTimezone: true }).notNull()
});

// ---- Phase 9b: News and Blog articles. The cover photograph columns are filled in 9c.
export const article = pgTable(
	'article',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		/** 'news' or 'blog' */
		kind: text('kind').notNull(),
		title: text('title').notNull(),
		excerpt: text('excerpt'),
		body: text('body').notNull().default(''),
		authorId: uuid('author_id')
			.notNull()
			.references(() => member.id),
		/** 'draft' or 'published'. Members only ever read published ones. */
		state: text('state').notNull().default('draft'),
		/** A plain date as typed; never in the future. Set when first published. */
		publishedOn: date('published_on'),
		publishedAt: timestamp('published_at', { withTimezone: true }),
		coverViewKey: text('cover_view_key').unique(),
		coverThumbKey: text('cover_thumb_key').unique(),
		coverViewBytes: integer('cover_view_bytes'),
		coverThumbBytes: integer('cover_thumb_bytes'),
		coverAlt: text('cover_alt'),
		createdBy: uuid('created_by')
			.notNull()
			.references(() => member.id),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedBy: uuid('updated_by')
			.notNull()
			.references(() => member.id),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(t) => [
		index('article_list_idx').on(t.state, t.kind, t.publishedOn, t.publishedAt),
		index('article_author_idx').on(t.authorId)
	]
);

/** News items only: up to three labelled links, shown under the text. */
export const articleLink = pgTable(
	'article_link',
	{
		articleId: uuid('article_id')
			.notNull()
			.references(() => article.id, { onDelete: 'cascade' }),
		position: integer('position').notNull(),
		label: text('label').notNull(),
		url: text('url').notNull()
	},
	(t) => [primaryKey({ columns: [t.articleId, t.position] })]
);
