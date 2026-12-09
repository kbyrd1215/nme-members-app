import { error, type RequestEvent } from '@sveltejs/kit';
import type { AuthContext } from '../auth/session.js';

/** Throws 401/403 unless the signed-in member holds the permission. Use in every load that shows protected data. */
export function requirePermission(locals: App.Locals, key: string): AuthContext {
	const auth = locals.auth;
	if (!auth) error(401, 'Not signed in');
	if (!auth.permissions.has(key)) error(403, 'You do not have permission to do that.');
	return auth;
}

/** Throws 401/403 unless the signed-in member holds at least one of the permissions (used by the administration area as a whole). */
export function requireAnyPermission(locals: App.Locals, keys: readonly string[]): AuthContext {
	const auth = locals.auth;
	if (!auth) error(401, 'Not signed in');
	if (!keys.some((k) => auth.permissions.has(k)))
		error(403, 'You do not have permission to do that.');
	return auth;
}

/** Throws 403 unless the signed-in member can open the section (classification or exception). */
export function requireSection(locals: App.Locals, key: string): AuthContext {
	const auth = locals.auth;
	if (!auth) error(401, 'Not signed in');
	if (!auth.sections.has(key)) error(403, 'You do not have access to that section.');
	return auth;
}

export function requireSignedIn(locals: App.Locals): AuthContext {
	if (!locals.auth) error(401, 'Not signed in');
	return locals.auth;
}

/**
 * Wraps a form action so it cannot run without its permission: the check is part of the structure,
 * not something each action has to remember (deny by default, SEC-003).
 */
export function guard<E extends RequestEvent, R>(
	permission: string,
	handler: (event: E, auth: AuthContext) => Promise<R> | R
) {
	return async (event: E): Promise<R> => {
		const auth = requirePermission(event.locals, permission);
		return handler(event, auth);
	};
}
