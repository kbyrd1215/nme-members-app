import { fail, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Actions } from './$types';
import { getAuth } from '#lib/server/auth/auth.js';
import { normaliseEmail, resetRequestBlocked } from '#lib/server/auth/lockout.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { user as userTable } from '#lib/server/db/auth-schema.js';
import { member } from '#lib/server/db/identity-schema.js';

const schema = z.object({ email: z.string().trim().min(3).max(254) });

export const actions: Actions = {
	default: async (event) => {
		const parsed = schema.safeParse(Object.fromEntries(await event.request.formData()));
		if (!parsed.success) return fail(400, { message: 'Enter your email address.' });
		const email = normaliseEmail(parsed.data.email);
		const db = getDb();

		const blocked = await resetRequestBlocked(db, email, ipOf(event));
		if (!blocked) {
			// Only active members get a link (T13): invited, deactivated and unknown addresses get none.
			const [row] = await db
				.select({ status: member.status })
				.from(userTable)
				.innerJoin(member, eq(member.userId, userTable.id))
				.where(eq(userTable.email, email))
				.limit(1);
			if (row?.status === 'active') {
				await getAuth().api.requestPasswordReset({ body: { email, redirectTo: '/login' } });
			}
		}
		// The same answer in every case, so the page cannot be used to discover who is a member.
		redirect(303, '/login?notice=reset-sent');
	}
};
