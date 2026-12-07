// Which address do we trust? Spike SP-3 showed that on Netlify x-forwarded-for can carry a
// client-supplied value, while x-nf-client-connection-ip always holds the real one.
export function clientIp(
	headers: Headers,
	isProduction: boolean,
	fallback?: () => string | null
): string | null {
	if (isProduction) {
		const v = headers.get('x-nf-client-connection-ip')?.trim();
		return v ? v : null; // missing header: callers fall back to one shared "unknown" bucket
	}
	const xff = headers.get('x-forwarded-for')?.split(',')[0]?.trim();
	if (xff) return xff;
	try {
		return fallback?.() ?? null;
	} catch {
		return null;
	}
}
