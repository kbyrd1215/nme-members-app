// SPIKE ONLY - delete after SP-1..SP-3. Guarded so it does nothing outside development
// except the read-only "headers" action used for SP-3 on a Netlify deploy preview.
import { json, error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { eq } from 'drizzle-orm';
import { getConfig } from '#lib/server/config.js';
import { getDb } from '#lib/server/db/client.js';
import { getSpikeAuth } from '#lib/server/auth/spike-auth.js';
import * as authSchema from '#lib/server/db/auth-schema.js';

export const GET: RequestHandler = async ({ url, request }) => {
	const action = url.searchParams.get('action');
	if (action === 'headers') {
		// SP-3: what does Netlify actually send? Only enabled when SPIKE_HEADERS=1 or in development.
		const on = process.env.SPIKE_HEADERS === '1' || getConfig().APP_ENV === 'development';
		if (!on) error(404);
		return json(Object.fromEntries(request.headers));
	}
	error(404);
};

export const POST: RequestHandler = async ({ url, request }) => {
	if (getConfig().APP_ENV !== 'development') error(404);
	const auth = getSpikeAuth();
	const db = getDb();
	const b = (await request.json().catch(() => ({}))) as Record<string, string>;
	const action = url.searchParams.get('action');

	try {
		switch (action) {
			case 'create': {
				// SP-1a: can an admin-style server call create a user with no known password?
				const random = crypto.randomUUID() + crypto.randomUUID();
				const r = await auth.api.createUser({
					body: { email: b.email, password: random, name: b.name ?? 'Spike User', role: 'user' }
				});
				return json({ ok: true, userId: r.user.id });
			}
			case 'set-password': {
				// SP-1b: set the first real password with no session (invitation flow)
				const r = await auth.api.setUserPassword({
					body: { userId: b.userId, newPassword: b.password }
				});
				return json({ ok: true, r });
			}
			case 'request-reset': {
				// SP-1c: reset link lifetime
				await auth.api.requestPasswordReset({
					body: { email: b.email, redirectTo: '/reset-password' }
				});
				const rows = await db.select().from(authSchema.verification);
				return json({
					ok: true,
					verification: rows.map((v) => ({
						identifier: v.identifier,
						expiresAt: v.expiresAt,
						createdAt: v.createdAt
					}))
				});
			}
			case 'set-password-ctx': {
				// SP-1b: set the first password with Better Auth's own hasher, no session needed
				const ctx = await auth.$context;
				const hash = await ctx.password.hash(b.password);
				await ctx.internalAdapter.updatePassword(b.userId, hash);
				return json({ ok: true });
			}
			case 'ban': {
				// SP-1e: banUser needs an admin session, so deactivate ourselves in one transaction
				await db.transaction(async (tx) => {
					await tx
						.update(authSchema.user)
						.set({ banned: true, banReason: 'deactivated' })
						.where(eq(authSchema.user.id, b.userId));
					await tx.delete(authSchema.session).where(eq(authSchema.session.userId, b.userId));
				});
				return json({ ok: true });
			}
			case 'unban': {
				await db
					.update(authSchema.user)
					.set({ banned: false, banReason: null, banExpires: null })
					.where(eq(authSchema.user.id, b.userId));
				return json({ ok: true });
			}
			case 'reset-2fa': {
				// SP-2d: admin 2FA reset has no documented API, so do it ourselves in one transaction
				await db.transaction(async (tx) => {
					await tx.delete(authSchema.twoFactor).where(eq(authSchema.twoFactor.userId, b.userId));
					await tx
						.update(authSchema.user)
						.set({ twoFactorEnabled: false })
						.where(eq(authSchema.user.id, b.userId));
				});
				return json({ ok: true });
			}
			case 'sessions': {
				const rows = await db
					.select({ id: authSchema.session.id })
					.from(authSchema.session)
					.where(eq(authSchema.session.userId, b.userId));
				return json({ count: rows.length });
			}
		}
	} catch (e) {
		return json(
			{ ok: false, error: String((e as Error)?.message ?? e), detail: e },
			{ status: 500 }
		);
	}
	error(404);
};
