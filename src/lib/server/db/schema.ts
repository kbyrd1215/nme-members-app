import { bigserial, index, inet, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

// Phase 0 tables. Phase 1 adds identity and authorization tables to this file.

export const auditLog = pgTable(
	'audit_log',
	{
		id: bigserial('id', { mode: 'number' }).primaryKey(),
		at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
		actorMemberId: uuid('actor_member_id'), // null for system actions
		action: text('action').notNull(), // e.g. 'member.deactivated'
		targetType: text('target_type'),
		targetId: text('target_id'),
		detail: jsonb('detail').notNull().default({}), // never passwords, tokens or codes
		ipAddress: inet('ip_address')
	},
	(t) => [index('audit_log_at_idx').on(t.at)]
);

export const errorLog = pgTable(
	'error_log',
	{
		id: bigserial('id', { mode: 'number' }).primaryKey(),
		at: timestamp('at', { withTimezone: true }).notNull().defaultNow(),
		requestId: text('request_id').notNull(),
		route: text('route'),
		memberId: uuid('member_id'),
		message: text('message').notNull(),
		stack: text('stack')
	},
	(t) => [index('error_log_at_idx').on(t.at)]
);
