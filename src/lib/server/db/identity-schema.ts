import {
	bigserial,
	boolean,
	index,
	integer,
	pgTable,
	primaryKey,
	text,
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
		anonymizedBy: uuid('anonymized_by')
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
