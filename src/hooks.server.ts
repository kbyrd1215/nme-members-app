import type { Handle, HandleServerError } from '@sveltejs/kit/hooks';
import { getSession } from '#lib/server/auth/session.js';
import { getConfig } from '#lib/server/config.js';
import { logError } from '#lib/server/errorlog.js';
import { securityHeaders } from '#lib/server/headers.js';

// Everything not listed here requires a signed-in member (REQ-AUTH-001, default deny).
// Better Auth's own /api/auth routes are NOT mounted, so there is nothing to list for them.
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

// A member who must set up two-factor can reach only these (REQ-AUTH-004).
const SETUP_ALLOWED = ['/account/security', '/logout', '/_app', '/favicon.ico'];

// Static assets and the health check never need the member lookup.
const NO_SESSION_ROOTS = ['/_app', '/favicon.ico', '/robots.txt', '/api/health'];

const under = (path: string, roots: string[]) =>
	roots.some((r) => path === r || path.startsWith(r + '/'));

export const handle: Handle = async ({ event, resolve }) => {
	const requestId = crypto.randomUUID();
	event.locals.requestId = requestId;

	const config = getConfig(); // fails fast if the configuration is invalid
	const path = event.url.pathname;
	const auth = under(path, NO_SESSION_ROOTS) ? null : await getSession(event);
	event.locals.auth = auth;

	let response: Response;
	if (!auth && !under(path, PUBLIC_ROOTS)) {
		response = path.startsWith('/api/')
			? new Response(JSON.stringify({ error: 'Not signed in' }), {
					status: 401,
					headers: { 'content-type': 'application/json' }
				})
			: new Response(null, { status: 303, headers: { location: '/login' } });
	} else if (auth?.mustSetUpTwoFactor && !under(path, SETUP_ALLOWED)) {
		response = path.startsWith('/api/')
			? new Response(JSON.stringify({ error: 'Two-factor setup required' }), {
					status: 403,
					headers: { 'content-type': 'application/json' }
				})
			: new Response(null, { status: 303, headers: { location: '/account/security/2fa-setup' } });
	} else {
		response = await resolve(event);
	}

	for (const [name, value] of Object.entries(securityHeaders(config.APP_ENV === 'production'))) {
		response.headers.set(name, value);
	}
	response.headers.set('X-Request-Id', requestId);
	return response;
};

export const handleError: HandleServerError = async (caught) => {
	const { event } = caught;
	const requestId = event.locals?.requestId ?? crypto.randomUUID();
	// SvelteKit's own 404s (unknown routes) are not worth logging.
	const isNotFound = caught.kind === 'framework' && caught.error.status === 404;
	if (!isNotFound) {
		await logError({
			requestId,
			route: event.url.pathname,
			memberId: event.locals?.auth?.memberId,
			error: caught.error
		});
	}
	return {
		message: 'Something went wrong. If you report this, include the reference shown below.',
		requestId
	};
};
