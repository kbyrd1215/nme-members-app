import type { AuthContext } from '#lib/server/auth/session.js';

declare global {
	namespace App {
		interface Error {
			message: string;
			requestId?: string;
		}
		interface Locals {
			requestId: string;
			/** The signed-in, active member with permissions, or null. Set once per request in hooks.server.ts. */
			auth: AuthContext | null;
		}
	}
}

export {};
