import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getAuth } from '#lib/server/auth/auth.js';

// POST only, so a link or image on another site cannot sign anyone out.
export const POST: RequestHandler = async ({ request }) => {
	await getAuth().api.signOut({ headers: request.headers });
	redirect(303, '/login?notice=signed-out');
};
