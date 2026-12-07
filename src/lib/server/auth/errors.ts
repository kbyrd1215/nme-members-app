/** Better Auth throws APIError with body.code such as INVALID_EMAIL_OR_PASSWORD. Read it without importing the class. */
export function authErrorCode(e: unknown): string | undefined {
	const any = e as { body?: { code?: string }; code?: string } | null;
	return any?.body?.code ?? any?.code;
}

export function authErrorStatus(e: unknown): number | undefined {
	const any = e as { statusCode?: number; status?: number | string } | null;
	if (typeof any?.statusCode === 'number') return any.statusCode;
	return typeof any?.status === 'number' ? any.status : undefined;
}
