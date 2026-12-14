// Adds the six starter race types that are missing. Idempotent: never changes a type an administrator edited, and skips
// a starter whose key or short label an administrator has since used for something else. Run with `npm run db:seed`.
import type { NeonDatabase } from 'drizzle-orm/neon-serverless';
import { raceType } from '../db/identity-schema.js';
import { STARTER_RACE_TYPES } from './starter-types.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function seedRaceTypes(db: NeonDatabase<any>): Promise<void> {
	await db
		.insert(raceType)
		.values(STARTER_RACE_TYPES.map((t) => ({ ...t })))
		.onConflictDoNothing();
}
