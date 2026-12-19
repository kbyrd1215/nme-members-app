// The path the hook uses to decide public, section and two-factor rules (Phase 10a).
// SvelteKit decodes the address before it picks a route (and leaves %2F alone), but url.pathname keeps the original
// percent-encoding. So /%66orum is the Forum page for routing, yet does not start with "/forum" as text. Matching on the
// raw text would let layer one (the hook) miss it; layer two (each page) would still refuse, but layer one must not depend on that.
// This decodes the same way SvelteKit does and collapses repeated slashes, so the hook sees what the router sees.
export function routingPath(pathname: string): string {
	let decoded: string;
	try {
		decoded = pathname
			.split('%25')
			.map((part) => decodeURI(part))
			.join('%25');
	} catch {
		decoded = pathname; // malformed encoding: keep the raw text, which matches no protected or public prefix
	}
	return decoded.replace(/\/{2,}/g, '/');
}
