import type { Handle, HandleServerError } from '@sveltejs/kit';
import { getSession } from '$lib/server/auth/session';
import { getConfig } from '$lib/server/config';
import { logError } from '$lib/server/errorlog';
import { securityHeaders } from '$lib/server/headers';

// Everything not listed here requires a signed-in member (REQ-AUTH-001, default deny).
const PUBLIC_ROOTS = [
	'/login',
	'/welcome',
	'/forgot-password',
	'/reset-password',
	'/api/health',
	'/dev',
	'/_app',
	'/favicon.ico',
	'/robots.txt'
];

function isPublic(path: string): boolean {
	return PUBLIC_ROOTS.some((root) => path === root || path.startsWith(root + '/'));
}

export const handle: Handle = async ({ event, resolve }) => {
	const requestId = crypto.randomUUID();
	event.locals.requestId = requestId;

	const config = getConfig(); // fails fast if the configuration is invalid
	const session = await getSession(event);
	const path = event.url.pathname;

	let response: Response;
	if (!session && !isPublic(path)) {
		response = path.startsWith('/api/')
			? new Response(JSON.stringify({ error: 'Not signed in' }), {
					status: 401,
					headers: { 'content-type': 'application/json' }
				})
			: new Response(null, { status: 303, headers: { location: '/login' } });
	} else {
		response = await resolve(event);
	}

	for (const [name, value] of Object.entries(securityHeaders(config.APP_ENV === 'production'))) {
		response.headers.set(name, value);
	}
	response.headers.set('X-Request-Id', requestId);
	return response;
};

export const handleError: HandleServerError = async ({ error, event, status }) => {
	const requestId = event.locals?.requestId ?? crypto.randomUUID();
	if (status !== 404) {
		await logError({ requestId, route: event.url.pathname, error });
	}
	return {
		message: 'Something went wrong. If you report this, include the reference shown below.',
		requestId
	};
};
