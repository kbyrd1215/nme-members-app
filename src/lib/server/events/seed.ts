// Adds the five starter event types that are missing. Idempotent: never changes a type an administrator edited, and skips
// a starter whose key, name or short label an administrator has since used for something else. Run with `npm run db:seed`.
import type { NeonDatabase } from 'drizzle-orm/neon-serverless';
import { eventType } from '../db/identity-schema.js';
import { STARTER_EVENT_TYPES } from './starter-types.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function seedEventTypes(db: NeonDatabase<any>): Promise<void> {
	await db
		.insert(eventType)
		.values(STARTER_EVENT_TYPES.map((t) => ({ ...t })))
		.onConflictDoNothing();
}
