// The formatting rules for News and Blog text (Phase 9b, decision P9-02). Browser-safe: the editor preview, the member pages
// and the server all use this one file.
//
// SAFETY: this parser never produces HTML. It returns plain data (blocks of text runs), and a Svelte component draws each run as an
// ordinary element, which Svelte escapes. Raw HTML typed by an editor is therefore just text. The only attribute that ever comes
// from the text is a link's address, and only an https address that passes safeHttpsUrl() is accepted. It never throws.

export const LINK_URL_MAX = 300;

export type Inline =
	| { t: 'text'; text: string }
	| { t: 'bold'; children: Inline[] }
	| { t: 'italic'; children: Inline[] }
	| { t: 'link'; label: string; href: string };
export type Block =
	| { type: 'p'; inline: Inline[] }
	| { type: 'h2' | 'h3'; inline: Inline[] }
	| { type: 'ul' | 'ol'; items: Inline[][] };

/** An https address of up to LINK_URL_MAX characters, no sign-in details, no spaces or control characters. Returns it cleaned, or null. */
export function safeHttpsUrl(input: string): string | null {
	const s = input.trim();
	if (s.length === 0 || s.length > LINK_URL_MAX) return null;
	for (const ch of s) {
		const c = ch.codePointAt(0) ?? 0;
		if (c <= 32 || c === 127) return null;
	}
	let u: URL;
	try {
		u = new URL(s);
	} catch {
		return null;
	}
	if (u.protocol !== 'https:' || u.username || u.password || !u.hostname.includes('.')) return null;
	return u.toString();
}

const MAX_DEPTH = 4;

function push(out: Inline[], text: string) {
	if (text === '') return;
	const last = out[out.length - 1];
	if (last && last.t === 'text') last.text += text;
	else out.push({ t: 'text', text });
}

/** Reads one run of text for **bold**, *italic* and [label](https://address). Anything that does not match stays as typed. */
export function parseInline(s: string, depth = 0, allowBold = true): Inline[] {
	const out: Inline[] = [];
	let i = 0;
	while (i < s.length) {
		const ch = s[i];
		if (ch === '[') {
			const close = s.indexOf(']', i + 1);
			if (close > i + 1 && s[close + 1] === '(') {
				const end = s.indexOf(')', close + 2);
				if (end > close + 2) {
					const label = s.slice(i + 1, close).trim();
					const href = safeHttpsUrl(s.slice(close + 2, end));
					if (label !== '' && href && !label.includes('[') && !label.includes('\n')) {
						out.push({ t: 'link', label, href });
						i = end + 1;
						continue;
					}
				}
			}
		} else if (ch === '*' && depth < MAX_DEPTH) {
			if (s[i + 1] === '*' && allowBold) {
				const close = s.indexOf('**', i + 2);
				if (close > i + 2) {
					out.push({ t: 'bold', children: parseInline(s.slice(i + 2, close), depth + 1, false) });
					i = close + 2;
					continue;
				}
			} else if (s[i + 1] !== '*' && s[i + 1] !== ' ' && s[i + 1] !== undefined) {
				let close = s.indexOf('*', i + 1);
				while (
					close !== -1 &&
					(s[close + 1] === '*' || s[close - 1] === ' ' || s[close - 1] === '*')
				)
					close = s.indexOf('*', close + 1);
				if (close > i + 1) {
					out.push({
						t: 'italic',
						children: parseInline(s.slice(i + 1, close), depth + 1, allowBold)
					});
					i = close + 1;
					continue;
				}
			}
		}
		push(out, ch);
		i++;
	}
	return out;
}

const BULLET = /^[-*] +(.*)$/;
const NUMBERED = /^\d{1,3}\. +(.*)$/;

/** Splits the text into paragraphs, headings (## and ###), bulleted lists and numbered lists. */
export function parseBlocks(text: string): Block[] {
	const lines = text.replace(/\r\n?/g, '\n').slice(0, 20000).split('\n');
	const blocks: Block[] = [];
	let para: string[] = [];
	let list: { type: 'ul' | 'ol'; items: Inline[][] } | null = null;
	const endPara = () => {
		if (para.length) blocks.push({ type: 'p', inline: parseInline(para.join('\n')) });
		para = [];
	};
	const endList = () => {
		if (list) blocks.push(list);
		list = null;
	};
	for (const raw of lines) {
		const line = raw.replace(/\s+$/, '');
		if (line.trim() === '') {
			endPara();
			endList();
			continue;
		}
		let m: RegExpExecArray | null;
		if (line.startsWith('### ') && line.slice(4).trim() !== '') {
			endPara();
			endList();
			blocks.push({ type: 'h3', inline: parseInline(line.slice(4).trim()) });
		} else if (line.startsWith('## ') && line.slice(3).trim() !== '') {
			endPara();
			endList();
			blocks.push({ type: 'h2', inline: parseInline(line.slice(3).trim()) });
		} else if ((m = BULLET.exec(line)) && m[1].trim() !== '') {
			endPara();
			if (list?.type !== 'ul') {
				endList();
				list = { type: 'ul', items: [] };
			}
			list.items.push(parseInline(m[1].trim()));
		} else if ((m = NUMBERED.exec(line)) && m[1].trim() !== '') {
			endPara();
			if (list?.type !== 'ol') {
				endList();
				list = { type: 'ol', items: [] };
			}
			list.items.push(parseInline(m[1].trim()));
		} else {
			endList();
			para.push(line);
		}
	}
	endPara();
	endList();
	return blocks;
}

/** The words of a run of text without the markers. */
export function inlineText(nodes: Inline[]): string {
	return nodes
		.map((n) => (n.t === 'text' ? n.text : n.t === 'link' ? n.label : inlineText(n.children)))
		.join('');
}

/** Cuts at a word boundary and adds an ellipsis when something was left out. */
export function cutAtWord(text: string, max: number): string {
	const t = text.replace(/\s+/g, ' ').trim();
	if (t.length <= max) return t;
	const cut = t.slice(0, max);
	const space = cut.lastIndexOf(' ');
	return `${(space > max / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

export const EXCERPT_MAX = 200;

/** The card text: the typed excerpt, or the first paragraph with the markers removed. */
export function excerptFor(excerpt: string | null, body: string): string {
	if (excerpt && excerpt.trim() !== '') return cutAtWord(excerpt, EXCERPT_MAX);
	const first = parseBlocks(body).find((b) => b.type === 'p') ?? parseBlocks(body)[0];
	if (!first) return '';
	const text = 'items' in first ? first.items.map(inlineText).join(' ') : inlineText(first.inline);
	return cutAtWord(text, EXCERPT_MAX);
}
