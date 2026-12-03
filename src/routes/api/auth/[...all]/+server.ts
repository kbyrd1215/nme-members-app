import type { RequestHandler } from './$types';
import { getSpikeAuth } from '#lib/server/auth/spike-auth.js';

const handler: RequestHandler = async ({ request }) => {
	console.log('[spike] auth handler hit:', request.method, request.url);
	const res = await getSpikeAuth().handler(request);
	console.log('[spike] auth handler answered:', res.status);
	return res;
};
export const GET = handler;
export const POST = handler;
