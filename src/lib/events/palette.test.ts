import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PALETTE } from './palette';

describe('palette and stylesheet', () => {
	it('has a pill class with the same colours for every palette entry', () => {
		// Prettier may reflow the CSS onto several lines, so compare the declarations, not the layout.
		const css = readFileSync(new URL('../ui/events.css', import.meta.url), 'utf8')
			.toLowerCase()
			.replace(/\s+/g, ' ');
		for (const p of PALETTE) {
			expect(css).toContain(
				`.pill-${p.key} { background: ${p.bg.toLowerCase()}; color: ${p.fg.toLowerCase()}; }`
			);
		}
	});
});
