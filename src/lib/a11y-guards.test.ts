// Site-wide accessibility structure tests (Phase 10b, P10-11). They read the source files, so a later change that breaks a
// rule we rely on for WCAG 2.2 AA fails in CI. They do not replace the scan, keyboard and screen-reader passes (T379 to T394).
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
const rel = (f: string) => f.slice(src.length).replace(/\\/g, '/').replace(/^\//, '');
const read = (f: string) => readFileSync(f, 'utf8');

const all = walk(src);
const svelte = all.filter((f) => f.endsWith('.svelte'));
const pages = svelte.filter((f) => f.endsWith('+page.svelte'));
const cssFiles = all.filter((f) => f.endsWith('.css'));

// Pages whose heading comes from a shared component (checked below).
const HEADING_FROM_COMPONENT = ['news/+page.svelte', 'news/blog/+page.svelte'];

describe('consistent help (WCAG 3.2.6)', () => {
	const layout = read(join(routes, '+layout.svelte'));

	it('keeps the club help address in one place', () => {
		expect(read(join(src, 'lib/help.ts'))).toContain("'admin@northmississippiendurance.com'");
	});

	it('shows the help line in the root layout, after the page content, for everyone (signed in or not)', () => {
		expect(layout).toContain('HELP_EMAIL');
		expect(layout).toContain('HELP_HREF');
		expect(layout).toContain('Need help?');
		const content = layout.indexOf('{@render children()}');
		const help = layout.indexOf('class="helpbar"');
		expect(content).toBeGreaterThan(-1);
		expect(help).toBeGreaterThan(content);
		// The footer is not inside the signed-in block: that block ends before the page content.
		const signedInBlockEnd = layout.indexOf('{/if}', layout.indexOf('{#if data.me}'));
		expect(help).toBeGreaterThan(signedInBlockEnd);
	});

	it('does not repeat the help line inside individual pages', () => {
		const copies = svelte
			.filter((f) => rel(f) !== 'routes/+layout.svelte' && /Need help\?/.test(read(f)))
			.map(rel);
		expect(copies).toEqual([]);
	});
});

describe('bypass blocks and landmarks', () => {
	const layout = read(join(routes, '+layout.svelte'));

	it('has a skip link that points at an element that exists', () => {
		expect(layout).toContain('href="#content"');
		expect(layout).toContain('id="content"');
	});

	it('puts the main navigation in a named nav', () => {
		expect(layout).toMatch(/<nav[^>]*aria-label="Main"/);
	});

	it('gives every page a title, one main area and a first-level heading', () => {
		const component = read(join(src, 'lib/ui/ArticleList.svelte'));
		expect(component).toContain('<h1');
		for (const f of pages) {
			const text = read(f);
			const r = rel(f).replace(/^routes\//, '');
			expect(text, `${r} needs a <title>`).toContain('<title>');
			expect(text, `${r} needs <main`).toContain('<main');
			if (!HEADING_FROM_COMPONENT.includes(r)) expect(text, `${r} needs an <h1`).toContain('<h1');
		}
	});

	it('has no page with two <main> areas', () => {
		const two = pages.filter((f) => (read(f).match(/<main\b/g) ?? []).length > 1).map(rel);
		expect(two).toEqual([]);
	});

	it('sets the page language and does not block zooming, when src/app.html is present', () => {
		const file = join(src, 'app.html');
		if (!existsSync(file)) return;
		const html = read(file);
		expect(html).toMatch(/<html[^>]*\blang="en"/);
		expect(html).not.toMatch(/user-scalable\s*=\s*(no|0)/i);
		expect(html).not.toMatch(/maximum-scale\s*=\s*[01](\.\d+)?\b(?!\d)/i);
	});
});

describe('names, text alternatives and structure', () => {
	it('gives every <img> an alt attribute (empty only for pictures that add nothing)', () => {
		const bad: string[] = [];
		for (const f of svelte) {
			for (const m of read(f).matchAll(/<img\b[^>]*>/g)) if (!/\balt=/.test(m[0])) bad.push(rel(f));
		}
		expect(bad).toEqual([]);
	});

	it('tells people when a link opens a new tab', () => {
		const bad: string[] = [];
		for (const f of svelte) {
			const text = read(f);
			for (const m of text.matchAll(/<a\b[^>]*target="_blank"[^>]*>[\s\S]*?<\/a>/g))
				if (!/opens in a new tab/.test(m[0])) bad.push(rel(f));
		}
		expect(bad).toEqual([]);
	});

	it('marks up every table with header cells', () => {
		const bad = svelte.filter((f) => /<table\b/.test(read(f)) && !/<th\b/.test(read(f))).map(rel);
		expect(bad).toEqual([]);
	});

	it('never uses a positive tabindex', () => {
		const bad = svelte.filter((f) => /tabindex="[1-9]/.test(read(f))).map(rel);
		expect(bad).toEqual([]);
	});

	it('gives every visible form control a label or an accessible name', () => {
		const bad: string[] = [];
		for (const f of svelte) {
			const text = read(f);
			for (const m of text.matchAll(/<(input|select|textarea)\b[^>]*>/g)) {
				const tag = m[0];
				if (/type="(hidden|submit|button|checkbox|radio)"/.test(tag) && /type="hidden"/.test(tag))
					continue;
				if (/type="hidden"/.test(tag)) continue;
				const named = /\baria-label(ledby)?=/.test(tag) || /\bid=/.test(tag) || /\bbind:/.test(tag);
				// A control wrapped in its own <label> has no id; accept that when the text has a <label> element at all.
				if (!named && !/<label\b/.test(text)) bad.push(`${rel(f)}: ${tag.slice(0, 60)}`);
			}
		}
		expect(bad).toEqual([]);
	});
});

describe('authentication (WCAG 3.3.8) and no dragging (WCAG 2.5.7)', () => {
	it('lets people paste and use a password manager on every password and code field', () => {
		const bad: string[] = [];
		for (const f of svelte) {
			const text = read(f);
			for (const m of text.matchAll(/<input\b[^>]*type="password"[^>]*>/g)) {
				if (!/autocomplete="(current|new)-password"/.test(m[0]))
					bad.push(`${rel(f)}: password field without autocomplete`);
			}
			for (const m of text.matchAll(/<input\b[^>]*name="code"[^>]*>/g)) {
				if (!/autocomplete="one-time-code"/.test(m[0]))
					bad.push(`${rel(f)}: code field without one-time-code`);
			}
			if (/\bonpaste\b|on:paste/.test(text)) bad.push(`${rel(f)}: blocks or handles paste`);
		}
		expect(bad).toEqual([]);
	});

	it('uses no puzzle or image test (CAPTCHA) anywhere', () => {
		const bad = svelte
			.filter((f) => /captcha|recaptcha|hcaptcha|turnstile/i.test(read(f)))
			.map(rel);
		expect(bad).toEqual([]);
	});

	it('needs no dragging: nothing is draggable and no pointer-drag handlers exist', () => {
		const bad = svelte
			.filter((f) =>
				/\bdraggable\b|\bondrag|\bondrop|\bonpointermove\b|\bonmousemove\b/.test(read(f))
			)
			.map(rel);
		expect(bad).toEqual([]);
	});
});

describe('announcing messages (WCAG 4.1.3)', () => {
	it('gives every notice and error box a status or alert role', () => {
		const bad: string[] = [];
		for (const f of svelte) {
			for (const m of read(f).matchAll(
				/<(p|div|section|aside)\b[^>]*class="(?:[^"]*\s)?(?:notice|error)(?:\s[^"]*)?"[^>]*>/g
			)) {
				if (!/role="(status|alert)"/.test(m[0])) bad.push(`${rel(f)}: ${m[0].slice(0, 60)}`);
			}
		}
		expect(bad).toEqual([]);
	});
});

describe('focus, layers and contrast (WCAG 2.4.7, 2.4.11, 1.4.3)', () => {
	const styleText = (f: string) => read(f);
	const inlineStyles = svelte.map((f) => ({ f, text: read(f) }));

	it('never removes the focus outline except on the page-content wrapper', () => {
		const bad: string[] = [];
		for (const f of [...cssFiles, ...svelte]) {
			for (const m of read(f).matchAll(/([^{}]*)\{[^{}]*\boutline\s*:\s*(none|0)\b[^{}]*\}/g)) {
				if (m[1].trim() !== '#content:focus') bad.push(`${rel(f)}: ${m[1].trim().slice(0, 50)}`);
			}
		}
		expect(bad).toEqual([]);
	});

	it('has nothing sticky or fixed that could cover a focused control, unless it is reviewed and listed here', () => {
		const SKIP_LINK_OK = ['lib/ui/ui.css']; // the skip link is positioned absolute and only moves into view when focused
		const bad = [...cssFiles.map((f) => ({ f, text: styleText(f) })), ...inlineStyles]
			.filter(
				({ f, text }) =>
					/position\s*:\s*(sticky|fixed)/.test(text) && !SKIP_LINK_OK.includes(rel(f))
			)
			.map(({ f }) => rel(f));
		expect(bad).toEqual([]);
	});

	it('does not lower the contrast of text with opacity', () => {
		const bad = [...cssFiles.map((f) => ({ f, text: styleText(f) })), ...inlineStyles]
			.filter(({ text }) => /[^-\w]opacity\s*:\s*0?\.\d/.test(text))
			.map(({ f }) => rel(f));
		expect(bad).toEqual([]);
	});

	it('has at least 4.5:1 contrast for every rule that sets both a text and a background colour with literal values', () => {
		const channel = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
		const luminance = (hex: string) => {
			let h = hex.replace('#', '');
			if (h.length === 3) h = [...h].map((c) => c + c).join('');
			const [r, g, b] = [0, 2, 4].map((i) => channel(parseInt(h.slice(i, i + 2), 16) / 255));
			return 0.2126 * r + 0.7152 * g + 0.0722 * b;
		};
		const ratio = (a: string, b: string) => {
			const x = luminance(a);
			const y = luminance(b);
			return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
		};
		const vars: Record<string, string> = {};
		for (const m of read(join(src, 'lib/ui/ui.css')).matchAll(
			/(--[\w-]+)\s*:\s*(#[0-9a-fA-F]{3,6})\s*;/g
		))
			vars[m[1]] = m[2];
		const value = (s: string | undefined): string | null => {
			if (!s) return null;
			const v = /var\((--[\w-]+)\)/.exec(s);
			if (v) return vars[v[1]] ?? null;
			const h = /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/.exec(s);
			return h ? h[0] : null;
		};
		const low: string[] = [];
		let checked = 0;
		for (const f of cssFiles) {
			for (const m of read(f).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
				const fg = value(/(?<![-\w])color\s*:\s*([^;]+)/.exec(m[2])?.[1]);
				const bg = value(/background(?:-color)?\s*:\s*([^;]+)/.exec(m[2])?.[1]);
				if (!fg || !bg) continue;
				checked += 1;
				const r = ratio(fg, bg);
				if (r < 4.5)
					low.push(`${rel(f)}: ${m[1].trim().slice(0, 40)} ${fg} on ${bg} = ${r.toFixed(2)}`);
			}
		}
		expect(checked).toBeGreaterThan(8);
		expect(low).toEqual([]);
	});
});

describe('target size (WCAG 2.5.8)', () => {
	it('keeps the small calendar controls at least 24 pixels (1.5rem) tall', () => {
		const css = read(join(src, 'lib/ui/calendar.css'));
		for (const cls of ['.cal-chip', '.cal-more', '.linkish']) {
			const rules = [
				...css.matchAll(new RegExp(`${cls.replace('.', '\\.')}\\s*\\{([^}]*)\\}`, 'g'))
			]
				.map((m) => m[1])
				.join(' ');
			expect(rules, cls).toMatch(/min-height\s*:\s*1\.5rem/);
		}
	});

	it('keeps the header links and the sign-out button at least 28 pixels (1.75rem) tall', () => {
		const css = read(join(src, 'lib/ui/ui.css'));
		expect(css).toMatch(/\.sitebar a,\s*\.linklike\s*\{[^}]*min-height:\s*1\.75rem/);
	});
});

describe('label in name (WCAG 2.5.3), announcements and reflow (Phase 10b live findings)', () => {
	const layout = read(join(routes, '+layout.svelte'));

	it('names the notifications link from its visible text, not from a different aria-label', () => {
		const link = /<a href=\{resolve\('\/notifications'\)\}[^>]*>/.exec(layout);
		expect(link).not.toBeNull();
		expect(link?.[0]).not.toContain('aria-label');
	});

	it('names calendar chips from their visible text', () => {
		const calendar = read(join(routes, 'calendar/+page.svelte'));
		const chips = [...calendar.matchAll(/<a\b[^>]*class="cal-chip[^>]*>/g)];
		expect(chips.length).toBeGreaterThan(0);
		for (const c of chips) expect(c[0]).not.toContain('aria-label');
	});

	it('moves focus to a saved, uploaded or removed message after the page changes', () => {
		expect(layout).toContain('.notice[role="status"]');
		expect(layout).toContain('.error[role="alert"]');
		expect(layout).toContain('message.focus()');
		expect(layout).toMatch(/\$effect\(/);
	});

	it('stacks data tables on narrow screens and labels each cell', () => {
		const css = read(join(src, 'lib/ui/ui.css'));
		expect(css).toMatch(/@media \(max-width: 40rem\)/);
		expect(css).toContain('attr(data-label)');
		expect(layout).toContain('dataset.label');
		for (const cls of ['simple', 'doc-versions', 'race-table'])
			expect(layout, cls).toContain(`table.${cls}`);
	});

	it('lets article cards shrink so long words wrap instead of scrolling sideways', () => {
		expect(read(join(src, 'lib/ui/content.css'))).toMatch(
			/\.article-card > div\s*\{[^}]*min-width:\s*0/
		);
	});
});
