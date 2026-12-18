// Structural security tests: they read the source files, so a future change that weakens the
// deny-by-default design fails in CI even before anyone runs the app.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const routes = join(process.cwd(), 'src/routes');

function walk(dir: string): string[] {
	return readdirSync(dir).flatMap((f) => {
		const p = join(dir, f);
		return statSync(p).isDirectory() ? walk(p) : [p];
	});
}

describe('route guards', () => {
	it('does not mount Better Auth HTTP routes (only our own form actions reach it)', () => {
		expect(existsSync(join(routes, 'api/auth'))).toBe(false);
	});

	it('wraps every admin action in guard(), so no action can skip its permission check (T3)', () => {
		const files = walk(join(routes, 'admin')).filter((f) => f.endsWith('+page.server.ts'));
		let actionCount = 0;
		for (const f of files) {
			const src = readFileSync(f, 'utf8');
			const m = src.match(/export const actions = \{([\s\S]*?)\} satisfies Actions;/);
			if (!m) continue;
			const entries = m[1].match(/^\t\w+:/gm) ?? [];
			const guarded = m[1].match(/^\t\w+: guard\(/gm) ?? [];
			actionCount += entries.length;
			expect(guarded.length, f).toBe(entries.length);
		}
		expect(actionCount).toBeGreaterThan(5);
	});

	it('requires the directory section in every directory page load, and a signed-in member in every profile page (3a)', () => {
		const need = (dir: string, call: string) => {
			const files = walk(join(routes, dir)).filter((f) => f.endsWith('+page.server.ts'));
			expect(files.length, dir).toBeGreaterThan(0);
			for (const f of files) expect(readFileSync(f, 'utf8'), f).toContain(call);
		};
		need('directory', "requireSection(locals, 'directory')");
		need('profile', 'requireSignedIn(');
	});

	it('photo endpoints require a signed-in member, check the origin, and never read a member id from the request (3b)', () => {
		const files = walk(join(routes, 'profile')).filter((f) => f.endsWith('+server.ts'));
		expect(files.length).toBeGreaterThanOrEqual(2);
		for (const f of files) {
			const src = readFileSync(f, 'utf8');
			expect(src, f).toContain('requireSignedIn(');
			expect(src, f).toContain('isSameOrigin(');
			expect(src, f).not.toMatch(/memberId'|member_id|params\./);
		}
	});

	it('keeps member notification pages to the signed-in member: no member id from the URL or the form (4a)', () => {
		const src = readFileSync(join(routes, 'notifications/+page.server.ts'), 'utf8');
		expect(src).toContain('requireSignedIn(');
		expect(src).not.toMatch(/params\./);
		expect(src).not.toMatch(/formString\(f, '(memberId|member_id)'\)/);
		expect((src.match(/requireSignedIn\(/g) ?? []).length).toBeGreaterThanOrEqual(4);
	});

	it('keeps the dashboard to the signed-in member: dismissing the setup card uses the session only (4b)', () => {
		const src = readFileSync(join(routes, '+page.server.ts'), 'utf8');
		expect(src).toContain('requireSignedIn(');
		expect(src).not.toMatch(/params\./);
		expect(src).not.toMatch(/formString\(/);
	});

	it('document upload endpoints need a document permission, check the origin, check the permission of the actual kind, and take the member from the session (6a)', () => {
		const files = walk(join(routes, 'admin/documents/upload')).filter((f) =>
			f.endsWith('+server.ts')
		);
		expect(files.length).toBe(2);
		for (const f of files) {
			const src = readFileSync(f, 'utf8');
			expect(src, f).toContain('requireAnyPermission(event.locals, DOCUMENT_PERMISSIONS)');
			expect(src, f).toContain('isSameOrigin(');
			expect(src, f).toContain('requirePermission(event.locals, MANAGE_PERMISSION[');
			expect(src, f).not.toMatch(/params\./);
			expect(src, f).not.toMatch(/b\.(memberId|member_id)|'memberId' in b/);
		}
	});

	it('every administration document page and action starts from a document permission, and the download route too (6a)', () => {
		for (const f of [
			'admin/documents/+page.server.ts',
			'admin/documents/new/+page.server.ts',
			'admin/documents/[id]/+page.server.ts',
			'admin/documents/[id]/download/+server.ts'
		]) {
			expect(readFileSync(join(routes, f), 'utf8'), f).toContain('requireAnyPermission(');
		}
		const actions = readFileSync(join(routes, 'admin/documents/[id]/+page.server.ts'), 'utf8');
		expect((actions.match(/^\t\w+: guard\(DOCUMENT_PERMISSIONS,/gm) ?? []).length).toBe(4);
		// The service, not the page, limits every change to the kinds this person manages.
		expect((actions.match(/manageableKinds\(auth\.permissions\)/g) ?? []).length).toBe(4);
	});

	it('opens every calendar page and RSVP action only with the calendar section, and takes the member from the session (5b)', () => {
		for (const f of ['calendar/+page.server.ts', 'calendar/[id]/+page.server.ts']) {
			const src = readFileSync(join(routes, f), 'utf8');
			expect(src, f).toContain("requireSection(locals, 'calendar')");
		}
		const detail = readFileSync(join(routes, 'calendar/[id]/+page.server.ts'), 'utf8');
		expect(detail).toContain("requireSection(event.locals, 'calendar')");
		expect(detail).not.toMatch(/formString\([^)]*'(memberId|member_id|viewer)'\)/);
		expect(detail).not.toMatch(/searchParams\.get\('(memberId|member_id)'\)/);
	});

	it('reads events for members only through events/visible.ts, so hidden events cannot leak (5b, P5-13)', () => {
		const memberFiles = [
			...walk(routes).filter(
				(p) => !p.includes(`${join(routes, 'admin')}`) && /\.(ts|svelte)$/.test(p)
			),
			join(process.cwd(), 'src/lib/server/dashboard/service.ts')
		];
		for (const f of memberFiles) {
			const src = readFileSync(f, 'utf8');
			expect(src, f).not.toContain('events/service');
			expect(src, f).not.toMatch(
				/\b(event|eventRsvp|eventType|eventTypeClassification)\b[^\n]*identity-schema/
			);
		}
		const calendarSrc =
			readFileSync(join(routes, 'calendar/+page.server.ts'), 'utf8') +
			readFileSync(join(routes, 'calendar/[id]/+page.server.ts'), 'utf8') +
			readFileSync(join(routes, '+page.server.ts'), 'utf8');
		expect(calendarSrc).toContain('events/visible.js');
		// The visibility rule itself: drafts need event.manage, and the type check names the viewer's classification.
		const visible = readFileSync(join(process.cwd(), 'src/lib/server/events/visible.ts'), 'utf8');
		expect(visible).toContain('if (v.canManage) return undefined');
		expect(visible).toContain('isNotNull(event.publishedAt)');
		expect(visible).toContain('etc.event_type_id');
	});

	it('opens every member document page and download route only with the section for its kind, and downloads answer "not found" through the shared query (6b)', () => {
		const expected: Record<string, [string, string]> = {
			'documents/+page.server.ts': ['club_documents', 'requireSection(locals'],
			'documents/[id]/download/+server.ts': ['club_documents', 'requireSection(event.locals'],
			'board/minutes/+page.server.ts': ['board_minutes', 'requireSection(locals'],
			'board/minutes/[id]/download/+server.ts': ['board_minutes', 'requireSection(event.locals'],
			'board/financial-statements/+page.server.ts': [
				'financial_statements',
				'requireSection(locals'
			],
			'board/financial-statements/[id]/download/+server.ts': [
				'financial_statements',
				'requireSection(event.locals'
			]
		};
		for (const [f, [section, call]] of Object.entries(expected)) {
			const src = readFileSync(join(routes, f), 'utf8');
			expect(src, f).toContain(`${call}, '${section}')`);
			expect(src, f).not.toMatch(/formString\([^)]*'(memberId|member_id)'\)/);
			if (f.endsWith('+server.ts')) {
				expect(src, f).toContain('visibleDownload(');
				expect(src, f).toContain("error(404, 'Not found')");
				expect(src, f).toContain('no-store');
			}
		}
		// Each download route offers only its own kinds.
		expect(readFileSync(join(routes, 'documents/[id]/download/+server.ts'), 'utf8')).toContain(
			"['bylaws', 'general']"
		);
		expect(readFileSync(join(routes, 'board/minutes/[id]/download/+server.ts'), 'utf8')).toContain(
			"['minutes']"
		);
		expect(
			readFileSync(join(routes, 'board/financial-statements/[id]/download/+server.ts'), 'utf8')
		).toContain("['financial']");
		// Restricted downloads are audited before the redirect is returned.
		for (const f of [
			'board/minutes/[id]/download/+server.ts',
			'board/financial-statements/[id]/download/+server.ts'
		]) {
			const src = readFileSync(join(routes, f), 'utf8');
			expect(src, f).toContain('auditDownload(');
			expect(src.indexOf('auditDownload('), f).toBeLessThan(src.indexOf('new Response('));
		}
	});

	it('reads documents for members only through documents/visible.ts, so drafts and limited documents cannot leak (6b)', () => {
		const memberFiles = [
			...walk(routes).filter(
				(p) => !p.includes(`${join(routes, 'admin')}`) && /\.(ts|svelte)$/.test(p)
			),
			join(process.cwd(), 'src/lib/server/dashboard/service.ts')
		];
		const allowedService = new Set(
			[
				'board/minutes/[id]/download/+server.ts',
				'board/financial-statements/[id]/download/+server.ts'
			].map((f) => join(routes, f))
		);
		for (const f of memberFiles) {
			const src = readFileSync(f, 'utf8');
			expect(src, f).not.toMatch(
				/\b(document|documentVersion|documentClassification|documentUpload)\b[^\n]*identity-schema/
			);
			// Only the two audited download routes may touch the administration service, and only for the audit entry.
			if (src.includes('documents/service')) {
				expect(allowedService.has(f), f).toBe(true);
				expect(src, f).toMatch(
					/import \{ auditDownload \} from '#lib\/server\/documents\/service\.js'/
				);
			}
		}
		const visible = readFileSync(
			join(process.cwd(), 'src/lib/server/documents/visible.ts'),
			'utf8'
		);
		// Section for the kind, published only, and the classification rule for general documents.
		expect(visible).toContain('viewer.sections.has(SECTION_FOR_KIND[k])');
		expect(visible).toContain('isNotNull(document.publishedAt)');
		expect(visible).toContain("document.kind <> 'general'");
		expect(visible).toContain('dc.document_id = document.id');
		expect(visible).toContain('m.id = ${viewer.memberId}');
		// The pages use it, and it has no manager bypass.
		expect(visible).not.toMatch(/\.manage|permissions/);
		for (const f of [
			'documents/+page.server.ts',
			'board/minutes/+page.server.ts',
			'board/financial-statements/+page.server.ts'
		]) {
			expect(readFileSync(join(routes, f), 'utf8'), f).toContain('documents/visible.js');
		}
	});

	it('opens every race type page and action only with race.manage_types, and no race type page is reachable by members (7a)', () => {
		const expected: Record<string, number> = {
			'admin/race-types/+page.server.ts': 1,
			'admin/race-types/[id]/+page.server.ts': 3
		};
		for (const [f, actionCount] of Object.entries(expected)) {
			const src = readFileSync(join(routes, f), 'utf8');
			expect(src, f).toContain("requirePermission(locals, 'race.manage_types')");
			expect((src.match(/^\t\w+: guard\('race\.manage_types',/gm) ?? []).length, f).toBe(
				actionCount
			);
			expect((src.match(/guard\(/g) ?? []).length, f).toBe(actionCount);
		}
		// Members never see race type administration code outside the admin routes, and the seed data holds the permission.
		const seed = readFileSync(join(process.cwd(), 'src/lib/server/authz/seed-data.ts'), 'utf8');
		expect(seed).toContain("key: 'race.manage_types'");
		const nonAdmin = walk(routes).filter(
			(p) => !p.includes(join(routes, 'admin')) && /\.(ts|svelte)$/.test(p)
		);
		for (const f of nonAdmin)
			expect(readFileSync(f, 'utf8'), f).not.toMatch(
				/createRaceType|editRaceType|setRaceTypeRetired/
			);
	});

	it('guards every race page by the Races section, takes the member from the session, and keeps manager actions behind race.manage (7b)', () => {
		const pages = walk(join(routes, 'races')).filter((p) => p.endsWith('+page.server.ts'));
		expect(pages.length).toBeGreaterThanOrEqual(5);
		for (const f of pages) {
			const src = readFileSync(f, 'utf8');
			expect(src, f).toContain('requireSection(');
			expect(src, f).toContain("'races'");
		}
		// The manager-only pages and actions check race.manage first.
		const entry = readFileSync(
			join(routes, 'races/[id]/entries/[memberId]/+page.server.ts'),
			'utf8'
		);
		expect(entry).toContain("requirePermission(locals, 'race.manage')");
		expect(entry).toContain("requirePermission(event.locals, 'race.manage')");
		const detail = readFileSync(join(routes, 'races/[id]/+page.server.ts'), 'utf8');
		expect(detail).toMatch(
			/addMember: async[\s\S]*?requirePermission\(event\.locals, 'race\.manage'\)/
		);
		// A member's own entry always uses the signed-in member's id.
		expect(detail).toMatch(/saveEntry\(getDb\(\), actor, event\.params\.id, a\.memberId, values\)/);
		expect(detail).toMatch(/removeEntry\(getDb\(\), actor, event\.params\.id, a\.memberId\)/);
	});

	it('reads race tables for member pages only through races/visible and races/service (7b)', () => {
		const allowed = [
			'races/visible.ts',
			'races/service.ts',
			'races/photos.ts',
			'documents/service.ts',
			'db/identity-schema.ts'
		];
		const lib = join(process.cwd(), 'src/lib/server');
		for (const f of walk(lib).filter((p) => /\.ts$/.test(p) && !/\.test\.ts$/.test(p))) {
			const norm = f.replace(/\\/g, '/');
			if (allowed.some((a) => norm.endsWith(a)) || norm.includes('db/migrations')) continue;
			expect(readFileSync(f, 'utf8'), f).not.toMatch(
				/\braceEntry\b|\bracePhoto(Upload)?\b|\.from\(race\)/
			);
		}
		for (const f of walk(routes).filter((p) => /\.(ts|svelte)$/.test(p))) {
			expect(readFileSync(f, 'utf8'), f).not.toMatch(/\braceEntry\b|\bracePhoto(Upload)?\b/);
		}
	});

	it('photograph endpoints require the Races section and the same origin, and take the member from the session only (7c)', () => {
		for (const name of ['ticket', 'confirm']) {
			const src = readFileSync(join(routes, `races/[id]/photos/${name}/+server.ts`), 'utf8');
			expect(src, name).toContain("requireSection(event.locals, 'races')");
			expect(src, name).toContain('isSameOrigin(');
			expect(src, name).toContain('memberId: a.memberId');
			expect(src, name).not.toMatch(/formString|searchParams|body\.memberId/);
		}
		const photo = readFileSync(join(routes, 'races/[id]/photos/[photoId]/+page.server.ts'), 'utf8');
		expect(photo).toContain('requireSection(');
		expect(photo).toMatch(/removeRacePhoto\(\s*getDb\(\),\s*\{\s*memberId: a\.memberId,/);
	});

	it('guards every forum page by the Forum section and reads the forum tables only through forum/visible and forum/service (8a)', () => {
		const pages = walk(join(routes, 'forum')).filter((p) => p.endsWith('+page.server.ts'));
		expect(pages.length).toBeGreaterThanOrEqual(2);
		for (const f of pages) {
			const src = readFileSync(f, 'utf8');
			expect(src, f).toContain('requireSection(');
			expect(src, f).toContain("'forum'");
		}
		const allowed = [
			'forum/visible.ts',
			'forum/service.ts',
			'forum/posts.ts',
			'forum/moderation.ts',
			'forum/seed.ts',
			'db/identity-schema.ts'
		];
		for (const f of walk(join(process.cwd(), 'src/lib/server')).filter(
			(p) => /\.ts$/.test(p) && !/\.test\.ts$/.test(p)
		)) {
			const norm = f.replace(/\\/g, '/');
			if (allowed.some((a) => norm.endsWith(a)) || norm.includes('db/migrations')) continue;
			expect(readFileSync(f, 'utf8'), f).not.toMatch(
				/\bforumCategory\b|\bforumCategoryRole\b|\bforumCategoryClassification\b|\bforumTopic\b|\bforumPost\b/
			);
		}
		for (const f of walk(routes).filter((p) => /\.(ts|svelte)$/.test(p))) {
			expect(readFileSync(f, 'utf8'), f).not.toMatch(
				/\bforumCategory\b|\bforumCategoryRole\b|\bforumCategoryClassification\b|\bforumTopic\b|\bforumPost\b/
			);
		}
	});

	it('forum pages need the Forum section, check start rights, and take the member from the session (8b)', () => {
		const pages = walk(join(routes, 'forum')).filter((p) => p.endsWith('+page.server.ts'));
		expect(pages.length).toBeGreaterThanOrEqual(5);
		for (const f of pages) {
			const src = readFileSync(f, 'utf8');
			expect(src, f).toMatch(/requireSection\(/);
			expect(src, f).not.toMatch(/formString\(\s*f,\s*'(memberId|member_id|authorId)'\s*\)/);
		}
		const newTopic = readFileSync(join(routes, 'forum/c/[id]/new/+page.server.ts'), 'utf8');
		expect(newTopic).toMatch(/canStart/);
		for (const rel of [
			'forum/c/[id]/new/+page.server.ts',
			'forum/t/[id]/+page.server.ts',
			'forum/t/[id]/posts/[postId]/+page.server.ts'
		]) {
			expect(readFileSync(join(routes, rel), 'utf8'), rel).toMatch(/memberId:\s*a\.memberId/);
		}
	});

	it('moderator actions check the category moderator right first, and the service re-checks the category and audits ids only (8c)', () => {
		const thread = readFileSync(join(routes, 'forum/t/[id]/+page.server.ts'), 'utf8');
		expect(thread).toMatch(/canModerate/);
		expect(thread).toMatch(/error\(403/);
		const removed = readFileSync(join(routes, 'forum/c/[id]/removed/+page.server.ts'), 'utf8');
		expect(removed).toMatch(/canModerate/);
		const manage = readFileSync(
			join(routes, 'forum/t/[id]/posts/[postId]/+page.server.ts'),
			'utf8'
		);
		expect(manage).toMatch(/moderatorEditPost\(\s*getDb\(\),\s*actor,\s*r\.category\.id/);
		const svc = readFileSync(join(process.cwd(), 'src/lib/server/forum/moderation.ts'), 'utf8');
		expect(svc.match(/topicIn\(tx, topicId, categoryId\)/g)?.length).toBe(3);
		for (const action of [
			'post_edited_by_moderator',
			'post_removed',
			'post_restored',
			'topic_removed',
			'topic_restored'
		])
			expect(svc).toContain(action);
		// audit detail carries ids only: never body, title or text
		expect([...svc.matchAll(/detail: \{([^}]*)\}/g)].map((m) => m[1]).join(' ')).not.toMatch(
			/body|title|text/
		);
		const search = readFileSync(join(routes, 'forum/search/+page.server.ts'), 'utf8');
		expect(search).toMatch(/requireSection\(/);
		expect(search).toMatch(/searchForum\(/);
	});

	it('sponsor pages: members need the Sponsors section, hidden sponsors and notes never reach them, and nothing renders raw HTML (9a)', () => {
		const member = walk(join(routes, 'sponsors')).filter((f) => f.endsWith('+page.server.ts'));
		expect(member.length).toBeGreaterThanOrEqual(2);
		for (const f of member) {
			const src = readFileSync(f, 'utf8');
			expect(src, f).toMatch(/requireSection\(locals,\s*'sponsors'\)/);
			expect(src, f).toMatch(/\/sponsors\/visible\.js/);
			expect(src, f).not.toMatch(/db\/identity-schema/);
		}
		const visible = readFileSync(join(process.cwd(), 'src/lib/server/sponsors/visible.ts'), 'utf8');
		expect(visible).toMatch(/eq\(sponsor\.hidden,\s*false\)/);
		expect(visible).not.toMatch(/notes/);
		const adminFiles = walk(join(routes, 'admin/sponsors'));
		for (const f of adminFiles.filter((x) => x.endsWith('+page.server.ts')))
			expect(readFileSync(f, 'utf8'), f).toMatch(
				/requirePermission\(locals,\s*'sponsor\.manage'\)/
			);
		for (const f of adminFiles.filter((x) => x.endsWith('+server.ts'))) {
			const src = readFileSync(f, 'utf8');
			expect(src, f).toMatch(/requirePermission\(event\.locals,\s*'sponsor\.manage'\)/);
			expect(src, f).toMatch(/isSameOrigin\(/);
		}
		for (const f of [
			...walk(join(routes, 'sponsors')),
			...adminFiles,
			...walk(join(process.cwd(), 'src/lib/ui')).filter((x) => /Sponsor|Logo/.test(x))
		]) {
			if (f.endsWith('.svelte')) expect(readFileSync(f, 'utf8'), f).not.toContain('{@html');
		}
	});

	it('only the sponsor modules read the sponsor tables, and every sponsor service change is audited with ids only (9a)', () => {
		const lib = join(process.cwd(), 'src/lib/server');
		const allowed = [
			'sponsors/visible.ts',
			'sponsors/service.ts',
			'sponsors/logo.ts',
			'db/identity-schema.ts'
		];
		for (const f of walk(lib).filter((x) => x.endsWith('.ts') && !x.endsWith('.test.ts'))) {
			const rel = f.replace(lib, '').replace(/\\/g, '/').replace(/^\//, '');
			if (allowed.includes(rel)) continue;
			expect(readFileSync(f, 'utf8'), rel).not.toMatch(/\.from\(\s*sponsor\s*\)/);
		}
		const svc = readFileSync(join(lib, 'sponsors/service.ts'), 'utf8');
		for (const a of [
			'sponsor.created',
			'sponsor.edited',
			'sponsor.hidden',
			'sponsor.shown',
			'sponsor.moved',
			'sponsor.deleted',
			'sponsor.logo_removed'
		])
			expect(svc).toContain(a);
		expect(readFileSync(join(lib, 'sponsors/logo.ts'), 'utf8')).toContain('sponsor.logo_set');
		for (const f of ['sponsors/service.ts', 'sponsors/logo.ts']) {
			const src = readFileSync(join(lib, f), 'utf8');
			expect([...src.matchAll(/detail: \{([^}]*)\}/g)].map((m) => m[1]).join(' ')).not.toMatch(
				/name|description|notes|website|key|url/i
			);
		}
	});

	it('news pages: members need the News & Blog section, drafts never reach them, and nothing renders raw HTML (9b)', () => {
		const member = walk(join(routes, 'news')).filter((f) => f.endsWith('+page.server.ts'));
		expect(member.length).toBeGreaterThanOrEqual(3);
		for (const f of member) {
			const src = readFileSync(f, 'utf8');
			expect(src, f).toMatch(/requireSection\(locals,\s*'news_blog'\)/);
			expect(src, f).toMatch(/content\/visible\.js/);
			expect(src, f).not.toMatch(/db\/identity-schema/);
		}
		const visible = readFileSync(join(process.cwd(), 'src/lib/server/content/visible.ts'), 'utf8');
		expect(visible.match(/eq\(article\.state,\s*'published'\)/g)?.length).toBe(3);
		const adminFiles = walk(join(routes, 'admin/content'));
		for (const f of adminFiles.filter((x) => x.endsWith('+page.server.ts')))
			expect(readFileSync(f, 'utf8'), f).toMatch(
				/requirePermission\(locals,\s*'content\.manage'\)/
			);
		const ui = walk(join(process.cwd(), 'src/lib/ui')).filter((x) => /Article/.test(x));
		expect(ui.length).toBeGreaterThanOrEqual(3);
		for (const f of [
			...walk(join(routes, 'news')),
			...adminFiles,
			...ui,
			join(process.cwd(), 'src/lib/content/format.ts')
		]) {
			if (f.endsWith('.svelte') || f.endsWith('.ts'))
				expect(readFileSync(f, 'utf8').replace(/\/\/.*$/gm, ''), f).not.toContain('{@html');
		}
	});

	it('only the content modules read the article tables, and every article change is audited with ids, kind and field names only (9b)', () => {
		const lib = join(process.cwd(), 'src/lib/server');
		const allowed = [
			'content/visible.ts',
			'content/service.ts',
			'content/cover.ts',
			'db/identity-schema.ts'
		];
		for (const f of walk(lib).filter((x) => x.endsWith('.ts') && !x.endsWith('.test.ts'))) {
			const rel = f.replace(lib, '').replace(/\\/g, '/').replace(/^\//, '');
			if (allowed.includes(rel)) continue;
			expect(readFileSync(f, 'utf8'), rel).not.toMatch(
				/\.(from|insert|update|delete)\(\s*article(Link)?\s*\)/
			);
		}
		const svc = readFileSync(join(lib, 'content/service.ts'), 'utf8');
		for (const a of [
			'article_created',
			'article_edited',
			'article_published',
			'article_unpublished',
			'article_deleted'
		])
			expect(svc).toContain(`content.${a}`);
		expect([...svc.matchAll(/detail: \{([^}]*)\}/g)].map((m) => m[1]).join(' ')).not.toMatch(
			/title|body|excerpt|text|label|url/i
		);
	});

	it('cover photographs: only content.manage may change them, the files stay private, and the audit never carries the description (9c)', () => {
		const lib = join(process.cwd(), 'src/lib/server');
		for (const f of ['ticket', 'confirm']) {
			const src = readFileSync(join(routes, 'admin/content/[id]/cover', f, '+server.ts'), 'utf8');
			expect(src, f).toMatch(/requirePermission\(event\.locals,\s*'content\.manage'\)/);
			expect(src, f).toMatch(/isSameOrigin\(/);
		}
		const cover = readFileSync(join(lib, 'content/cover.ts'), 'utf8');
		for (const a of ['content.photo_set', 'content.photo_removed']) expect(cover).toContain(a);
		expect(cover).toContain('looksLikeJpeg');
		expect(cover).toContain('headObject');
		expect([...cover.matchAll(/detail: \{([^}]*)\}/g)].map((m) => m[1]).join(' ')).not.toMatch(
			/\b(alt|description|title|key|url)\s*:/i
		);
		// The public pages receive signed, expiring addresses only, never a storage key.
		const visible = readFileSync(join(lib, 'content/visible.ts'), 'utf8');
		expect(visible).toContain('presignGet');
		for (const f of walk(join(routes, 'news')).filter(
			(x) => x.endsWith('+page.svelte') || x.endsWith('+page.server.ts')
		))
			expect(readFileSync(f, 'utf8'), f).not.toMatch(/coverViewKey|coverThumbKey/);
	});

	it('never reads a member id from the profile edit forms or URL (a member can only change their own profile)', () => {
		const src = readFileSync(join(routes, 'profile/edit/+page.server.ts'), 'utf8');
		expect(src).not.toMatch(/params\./);
		expect(src).not.toMatch(/formString\(f, '(memberId|member_id|id)'\)/);
	});

	it('requires a permission in every admin page load', () => {
		for (const f of walk(join(routes, 'admin')).filter(
			(p) => p.endsWith('+page.server.ts') || p.endsWith('+layout.server.ts')
		)) {
			expect(readFileSync(f, 'utf8'), f).toMatch(/require(Any)?Permission\(/);
		}
	});

	it('keeps public routes limited to the agreed list', () => {
		const hooks = readFileSync(join(process.cwd(), 'src/hooks.server.ts'), 'utf8');
		const block = hooks.match(/const PUBLIC_ROOTS = \[([\s\S]*?)\];/)![1];
		const roots = [...block.matchAll(/'([^']+)'/g)].map((m) => m[1]).sort();
		expect(roots).toEqual([
			'/_app',
			'/api/health',
			'/dev',
			'/favicon.ico',
			'/forgot-password',
			'/login',
			'/reset-password',
			'/robots.txt',
			'/welcome'
		]);
	});
});
