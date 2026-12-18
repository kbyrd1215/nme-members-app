import { describe, expect, it } from 'vitest';
import {
	cutAtWord,
	excerptFor,
	inlineText,
	parseBlocks,
	parseInline,
	safeHttpsUrl,
	type Block,
	type Inline
} from './format';

const t = (text: string): Inline => ({ t: 'text', text });

describe('safeHttpsUrl', () => {
	it('accepts plain https addresses', () => {
		expect(safeHttpsUrl('https://example.org/a?b=1')).toBe('https://example.org/a?b=1');
	});
	it('refuses everything else', () => {
		for (const bad of [
			'http://example.org',
			'javascript:alert(1)',
			'JaVaScRiPt:alert(1)',
			'data:text/html,x',
			'ftp://example.org',
			'//example.org',
			'example.org',
			'https://user:pw@example.org',
			'https://localhost',
			'https://exa mple.org',
			'https://example.org/\u0000',
			'',
			'   ',
			'https://' + 'a'.repeat(300) + '.org'
		]) {
			expect(safeHttpsUrl(bad), bad).toBeNull();
		}
	});
});

describe('parseInline', () => {
	it('reads bold, italic and links', () => {
		expect(parseInline('a **b** c *d* e')).toEqual([
			t('a '),
			{ t: 'bold', children: [t('b')] },
			t(' c '),
			{ t: 'italic', children: [t('d')] },
			t(' e')
		]);
		expect(parseInline('[the club](https://example.org)')).toEqual([
			{ t: 'link', label: 'the club', href: 'https://example.org/' }
		]);
	});
	it('nests italic inside bold and bold inside italic', () => {
		expect(parseInline('**a *b* c**')).toEqual([
			{ t: 'bold', children: [t('a '), { t: 'italic', children: [t('b')] }, t(' c')] }
		]);
		expect(parseInline('*a **b** c*')).toEqual([
			{ t: 'italic', children: [t('a '), { t: 'bold', children: [t('b')] }, t(' c')] }
		]);
	});
	it('leaves unmatched markers exactly as typed', () => {
		for (const s of [
			'*',
			'**',
			'***',
			'a * b',
			'2 * 3 * 4',
			'**a',
			'*a',
			'[a',
			'[a]',
			'[a](',
			'[a](https://',
			'[](https://example.org)',
			'[ ](https://example.org)',
			'x]y(z)'
		]) {
			expect(inlineText(parseInline(s)), s).toBe(s);
		}
	});
	it('does not make links from unsafe addresses', () => {
		for (const s of [
			'[x](javascript:alert(1))',
			'[x](http://example.org)',
			'[x]()',
			'[x](data:text/html;base64,AAAA)',
			'[x]( javascript:alert(1))'
		]) {
			const r = parseInline(s);
			expect(
				r.some((n) => n.t === 'link'),
				s
			).toBe(false);
		}
	});
	it('shows HTML as text', () => {
		const s = '<script>alert(1)</script> <b>x</b> <img src=x onerror=alert(1)>';
		expect(parseInline(s)).toEqual([t(s)]);
	});
	it('keeps markers inside link labels out of the label formatting', () => {
		const r = parseInline('[**x**](https://example.org)');
		expect(r).toEqual([{ t: 'link', label: '**x**', href: 'https://example.org/' }]);
	});
	it('finishes quickly on very long unmatched input', () => {
		const start = Date.now();
		for (const ch of ['[', '*', '**', '[a](']) parseInline(ch.repeat(10000));
		expect(Date.now() - start).toBeLessThan(2000);
	});
});

describe('parseBlocks', () => {
	it('splits paragraphs on blank lines and keeps single line breaks', () => {
		const b = parseBlocks('one\ntwo\n\nthree');
		expect(b).toEqual<Block[]>([
			{ type: 'p', inline: [t('one\ntwo')] },
			{ type: 'p', inline: [t('three')] }
		]);
	});
	it('reads headings, lists and mixed content', () => {
		const b = parseBlocks('## Title\nintro\n- a\n- b\n\n1. x\n2. y\n### Small');
		expect(b.map((x) => x.type)).toEqual(['h2', 'p', 'ul', 'ol', 'h3']);
		expect(b[2]).toEqual({ type: 'ul', items: [[t('a')], [t('b')]] });
	});
	it('treats a star followed by a space as a list and a star followed by a word as italic', () => {
		expect(parseBlocks('* item').map((x) => x.type)).toEqual(['ul']);
		expect(parseBlocks('*word*')).toEqual([
			{ type: 'p', inline: [{ t: 'italic', children: [t('word')] }] }
		]);
	});
	it('does not make headings from other markers', () => {
		for (const s of ['# one', '#### four', '##nospace', '## ', '###'])
			expect(
				parseBlocks(s).every((b) => b.type === 'p'),
				s
			).toBe(true);
	});
	it('handles windows line breaks, empty text and huge lines', () => {
		expect(parseBlocks('a\r\n\r\nb')).toHaveLength(2);
		expect(parseBlocks('')).toEqual([]);
		expect(parseBlocks('   \n\n  ')).toEqual([]);
		expect(() => parseBlocks('x'.repeat(100000))).not.toThrow();
	});
	it('never produces anything but the listed block and run kinds, whatever the input', () => {
		const attacks = [
			'<script>alert(1)</script>',
			'[a](javascript:alert(1))',
			'**<img src=x onerror=alert(1)>**',
			'- <b>x</b>',
			'## <svg onload=alert(1)>',
			'[x](https://example.org" onclick="alert(1))',
			'[x](https://example.org/<script>)'
		];
		const walk = (n: Inline): void => {
			expect(['text', 'bold', 'italic', 'link']).toContain(n.t);
			if (n.t === 'bold' || n.t === 'italic') n.children.forEach(walk);
			if (n.t === 'link') expect(n.href.startsWith('https://')).toBe(true);
			if (n.t === 'link') expect(/["'<> ]/.test(n.href)).toBe(false);
		};
		for (const a of attacks) {
			for (const b of parseBlocks(a)) {
				expect(['p', 'h2', 'h3', 'ul', 'ol']).toContain(b.type);
				if ('items' in b) b.items.flat().forEach(walk);
				else b.inline.forEach(walk);
			}
		}
	});
});

describe('excerpts', () => {
	it('uses the typed excerpt when there is one', () => {
		expect(excerptFor('  Typed  ', 'body')).toBe('Typed');
	});
	it('takes the first paragraph without markers when empty', () => {
		expect(
			excerptFor('', '## Head\n\nSome **bold** and [a link](https://example.org) here.\n\nSecond')
		).toBe('Some bold and a link here.');
		expect(excerptFor(null, '- one\n- two')).toBe('one two');
		expect(excerptFor(null, '')).toBe('');
	});
	it('cuts long text at a word with an ellipsis', () => {
		const out = cutAtWord('word '.repeat(100), 200);
		expect(out.length).toBeLessThanOrEqual(201);
		expect(out.endsWith('word…')).toBe(true);
		expect(cutAtWord('short', 200)).toBe('short');
	});
});
