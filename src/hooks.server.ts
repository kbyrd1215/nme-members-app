import type { Handle, HandleServerError } from '@sveltejs/kit/hooks';
import { getSession } from '#lib/server/auth/session.js';
import { routingPath } from '#lib/server/authz/path.js';
import { sectionForPath } from '#lib/server/authz/sections.js';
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

/** True when the path belongs to a section this member cannot open. Paths outside every section are not affected. */
function deniedSection(sections: ReadonlySet<string>, path: string): boolean {
	const key = sectionForPath(path);
	return key !== null && !sections.has(key);
}

function forbidden(path: string): Response {
	if (path.startsWith('/api/')) {
		return new Response(JSON.stringify({ error: 'Forbidden' }), {
			status: 403,
			headers: { 'content-type': 'application/json' }
		});
	}
	const html =
		'<!doctype html><html lang="en"><head><meta charset="utf-8"><title>No access</title><meta name="viewport" content="width=device-width,initial-scale=1"></head>' +
		'<body style="font-family:system-ui,sans-serif;max-width:40rem;margin:3rem auto;padding:0 1rem"><h1>You do not have access to this section</h1>' +
		'<p>If you think you should, ask a club administrator.</p><p><a href="/">Back to Home</a></p></body></html>';
	return new Response(html, {
		status: 403,
		headers: { 'content-type': 'text/html; charset=utf-8' }
	});
}

export const handle: Handle = async ({ event, resolve }) => {
	const requestId = crypto.randomUUID();
	event.locals.requestId = requestId;

	const config = getConfig(); // fails fast if the configuration is invalid
	// Match on what the router will see, not on the raw text of the address (Phase 10a).
	const path = routingPath(event.url.pathname);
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
	} else if (auth && !deniedSection(auth.sections, path)) {
		response = await resolve(event);
	} else if (auth) {
		// Layer one of two: refuse before any page code runs. Each load and action also checks (layer two).
		response = forbidden(path);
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
