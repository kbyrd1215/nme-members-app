import type { RequestEvent } from '@sveltejs/kit';

export type Session = { memberId: string };

/**
 * Phase 0 placeholder: nobody is signed in yet, so every protected route redirects to /login.
 * Phase 1 replaces this with the Better Auth session lookup. The default-deny wiring in
 * hooks.server.ts does not change.
 */
export async function getSession(_event: RequestEvent): Promise<Session | null> {
	return null;
}
