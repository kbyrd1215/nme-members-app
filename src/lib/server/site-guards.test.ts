// Site-wide structural tests (Phase 10a). They read the source files, so a future change that weakens the deny-by-default
// design fails in CI even before anyone runs the app. Feature-by-feature tests stay in guards.test.ts; these cover EVERYTHING.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const src = join(root, 'src');
const routes = join(src, 'routes');

function walk(dir: string): string[] {
	return readdirSync(dir).flatMap((f) => {
		const p = join(dir, f);
		return statSync(p).isDirectory() ? walk(p) : [p];
	});
}
const rel = (base: string, f: string) =>
	f.slice(base.length).replace(/\\/g, '/').replace(/^\//, '');
const read = (f: string) => readFileSync(f, 'utf8');
const noComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const routeFiles = walk(routes).filter((f) => /\+(page|layout)\.server\.ts$|\+server\.ts$/.test(f));

// Routes that are reachable without signing in, or that sign the member out. Every entry was reviewed in Phase 10a.
// Adding a route here is a visible, deliberate act in a pull request.
const PUBLIC_ROUTES = [
	'+layout.server.ts', // returns nothing unless someone is signed in
	'api/health/+server.ts', // answers only whether the app and database respond
	'dev/throw/+server.ts', // answers 404 unless APP_ENV is development (see the dev-routes test)
	'forgot-password/+page.server.ts',
	'login/+page.server.ts',
	'login/2fa/+page.server.ts',
	'logout/+server.ts',
	'reset-password/[token]/+page.server.ts',
	'welcome/[token]/+page.server.ts'
];

const ACCESS_CHECK =
	/\b(requireSignedIn|requireSection|requirePermission|requireAnyPermission|guard)\(/;

describe('every route is guarded (deny by default)', () => {
	it('finds the route files', () => {
		expect(routeFiles.length).toBeGreaterThan(60);
	});

	it('requires a recognised access check in every route file that is not on the public list', () => {
		const missing = routeFiles
			.map((f) => rel(routes, f))
			.filter(
				(r) => !PUBLIC_ROUTES.includes(r) && !ACCESS_CHECK.test(noComments(read(join(routes, r))))
			);
		expect(missing).toEqual([]);
	});

	it('has no stale entry on the public list', () => {
		const present = routeFiles.map((f) => rel(routes, f));
		for (const p of PUBLIC_ROUTES) expect(present, p).toContain(p);
	});

	it('keeps the public list in step with the hook: every public route sits under a public root, or is the logout or root layout', () => {
		const hook = read(join(src, 'hooks.server.ts'));
		const roots = [
			...hook
				.slice(
					hook.indexOf('const PUBLIC_ROOTS'),
					hook.indexOf('];', hook.indexOf('const PUBLIC_ROOTS'))
				)
				.matchAll(/'(\/[^']*)'/g)
		].map((m) => m[1]);
		for (const p of PUBLIC_ROUTES) {
			if (p === '+layout.server.ts' || p === 'logout/+server.ts') continue;
			const url = '/' + p.replace(/\/?\+(page|layout)?\.?server\.ts$/, '');
			expect(
				roots.some((r) => url === r || url.startsWith(r + '/')),
				p
			).toBe(true);
		}
	});

	it('makes the hook match on the router’s view of the address, not the raw text', () => {
		const hook = noComments(read(join(src, 'hooks.server.ts')));
		expect(hook).toMatch(/routingPath\(\s*event\.url\.pathname\s*\)/);
		expect(hook).not.toMatch(/const path = event\.url\.pathname/);
	});
});

describe('requests that change things come from this site', () => {
	// POST, PUT, PATCH or DELETE handlers in +server.ts files must check the Origin header themselves. The one exception is signing out:
	// it changes nothing but the caller's own session, and SvelteKit's own cross-site form check already covers it.
	const REVIEWED = ['logout/+server.ts'];
	it('uses isSameOrigin in every +server.ts that accepts a change', () => {
		const bad = routeFiles
			.filter((f) => f.endsWith('+server.ts'))
			.map((f) => rel(routes, f))
			.filter(
				(r) =>
					/export const (POST|PUT|PATCH|DELETE)\b/.test(read(join(routes, r))) &&
					!/isSameOrigin\(/.test(read(join(routes, r))) &&
					!REVIEWED.includes(r)
			);
		expect(bad).toEqual([]);
	});
	it('has no stale entry on the reviewed list', () => {
		for (const r of REVIEWED) expect(existsSync(join(routes, r)), r).toBe(true);
	});
});

describe('nothing renders raw HTML', () => {
	it('has no {@html} in any file under src', () => {
		const bad = walk(src)
			.filter((f) => f.endsWith('.svelte') || (f.endsWith('.ts') && !f.endsWith('.test.ts')))
			.filter((f) => noComments(read(f)).includes('{@html'))
			.map((f) => rel(src, f));
		expect(bad).toEqual([]);
	});
	it('has no innerHTML, outerHTML or document.write in application code', () => {
		const bad = walk(src)
			.filter((f) => f.endsWith('.svelte') || (f.endsWith('.ts') && !f.endsWith('.test.ts')))
			.filter((f) => /\.(innerHTML|outerHTML)\s*=|document\.write\(/.test(noComments(read(f))))
			.map((f) => rel(src, f));
		expect(bad).toEqual([]);
	});
});

describe('development routes cannot run in production', () => {
	it('answers 404 unless APP_ENV is development in every route under /dev', () => {
		const dev = routeFiles.filter((f) => rel(routes, f).startsWith('dev/'));
		for (const f of dev)
			expect(noComments(read(f)), f).toMatch(/APP_ENV\s*!==\s*'development'\s*\)\s*error\(\s*404/);
	});
});

// ---- Audit detail ----------------------------------------------------------------------------------------------------------
// The audit log records who did what to which record, with ids, kinds and the NAMES of changed fields; never free text that a person
// typed. The access modules (roles, classifications, exceptions) and the member modules record role and classification names, an
// administrator's exception reason (REQ-PERM-011) and the email address of a created or deleted member, by design; the auth module
// records sign-in facts. Every other module is held to the rule below.
const AUDIT_EXEMPT_DIRS = ['access/', 'members/', 'auth/'];
const FORBIDDEN_DETAIL_KEYS = [
	'title',
	'name',
	'body',
	'text',
	'description',
	'notes',
	'note',
	'label',
	'url',
	'address',
	'excerpt',
	'comment',
	'message',
	'alt',
	'website',
	'subject',
	'content',
	'key',
	'filename',
	'location',
	'email'
];

/** The top-level keys of every `detail: { ... }` object literal in a source file. */
function detailKeys(source: string): string[] {
	const keys: string[] = [];
	const text = noComments(source);
	let at = text.indexOf('detail:');
	while (at !== -1) {
		const i = text.indexOf('{', at);
		const between = text.slice(at + 7, i).trim();
		if (i !== -1 && between === '') {
			let depth = 0;
			let start = i + 1;
			for (let j = i; j < text.length; j++) {
				const c = text[j];
				if (c === '{' || c === '[' || c === '(') depth++;
				else if (c === '}' || c === ']' || c === ')') {
					depth--;
					if (depth === 0) {
						keys.push(...topLevelKeys(text.slice(start, j)));
						break;
					}
				} else if (c === ',' && depth === 1) {
					keys.push(...topLevelKeys(text.slice(start, j)));
					start = j + 1;
				}
			}
		}
		at = text.indexOf('detail:', at + 7);
	}
	return keys;
}
function topLevelKeys(part: string): string[] {
	const t = part.trim();
	if (t === '' || t.startsWith('...')) return [];
	const m = /^([A-Za-z_$][\w$]*)/.exec(t);
	return m ? [m[1]] : [];
}

describe('the audit log never carries typed text', () => {
	const serverFiles = walk(join(src, 'lib/server')).filter(
		(f) => f.endsWith('.ts') && !f.endsWith('.test.ts')
	);
	const routeSources = routeFiles;

	it('reads detail keys correctly (self-check of this test)', () => {
		expect(
			detailKeys("writeAudit({ detail: { kind, fields: changed, by: owner ? 'a' : 'b' } })")
		).toEqual(['kind', 'fields', 'by']);
		expect(detailKeys('x({ detail: { title: t, nested: { a: 1 } }, other })')).toEqual([
			'title',
			'nested'
		]);
		expect(detailKeys('x({ ...base, detail: { kind } }, tx)')).toEqual(['kind']);
	});

	it('uses no free-text key in the detail of any audit entry outside the reviewed modules', () => {
		const offenders: string[] = [];
		for (const f of [...serverFiles, ...routeSources]) {
			const r = f.startsWith(routes) ? 'routes/' + rel(routes, f) : rel(join(src, 'lib/server'), f);
			if (AUDIT_EXEMPT_DIRS.some((d) => r.startsWith(d))) continue;
			for (const k of detailKeys(read(f))) {
				if (FORBIDDEN_DETAIL_KEYS.includes(k.toLowerCase())) offenders.push(`${r}: ${k}`);
			}
		}
		expect(offenders).toEqual([]);
	});

	it('keeps the secret-key guard that writeAudit runs on every entry', () => {
		const audit = read(join(src, 'lib/server/audit.ts'));
		expect(audit).toContain('assertSafeDetail');
	});
});

// ---- Content Security Policy -----------------------------------------------------------------------------------------------
describe('the Content Security Policy', () => {
	const file = ['vite.config.ts', 'svelte.config.js']
		.map((n) => join(root, n))
		.find((p) => existsSync(p));
	it('is configured', () => {
		expect(file, 'vite.config.ts or svelte.config.js').toBeTruthy();
		expect(noComments(read(file as string))).toMatch(/csp\s*:/);
	});
	it('has no wildcard source, no eval, and no inline or data scripts', () => {
		const cfg = noComments(read(file as string));
		const csp = cfg.slice(cfg.search(/csp\s*:/));
		expect(csp).not.toMatch(/'\*'/);
		expect(csp).not.toContain('unsafe-eval');
		const scriptSrc = /'script-src'\s*:\s*\[([^\]]*)\]/.exec(csp);
		expect(scriptSrc, 'script-src directive').toBeTruthy();
		expect(scriptSrc?.[1] ?? '').not.toContain('unsafe-inline');
		expect(scriptSrc?.[1] ?? '').not.toContain('data:');
	});
	it('forbids framing and plug-ins and fixes the base address', () => {
		const cfg = noComments(read(file as string));
		expect(cfg).toMatch(/'frame-ancestors'\s*:\s*\[\s*'none'\s*\]/);
		expect(cfg).toMatch(/'object-src'\s*:\s*\[\s*'none'\s*\]/);
		expect(cfg).toMatch(/'base-uri'\s*:\s*\[\s*'self'\s*\]/);
	});
});
