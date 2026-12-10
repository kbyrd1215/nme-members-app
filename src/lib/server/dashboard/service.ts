// Dashboard-only data (Phase 4b). The member id always comes from the session.
import { eq } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { memberProfile } from '../db/identity-schema.js';

/** True until the member dismisses the "Set up your profile" card. */
export async function showSetupPrompt(db: Db, memberId: string): Promise<boolean> {
	const [r] = await db
		.select({ d: memberProfile.setupDismissedAt })
		.from(memberProfile)
		.where(eq(memberProfile.memberId, memberId))
		.limit(1);
	return !r || r.d === null;
}

export async function dismissSetupPrompt(db: Db, memberId: string): Promise<void> {
	const now = new Date();
	await db
		.insert(memberProfile)
		.values({ memberId, setupDismissedAt: now })
		.onConflictDoUpdate({ target: memberProfile.memberId, set: { setupDismissedAt: now } });
}
