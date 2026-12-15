// Event type colours. Browser-safe (used by pages and by the server rules). A pill uses `bg` behind `fg` text.
// The same values are written out as CSS classes in src/lib/ui/events.css; rules.test.ts checks every pair meets 4.5:1 contrast.
export const PALETTE = [
	{ key: 'teal', label: 'Teal', bg: '#1B766E', fg: '#FFFFFF' },
	{ key: 'burgundy', label: 'Burgundy', bg: '#8C1D40', fg: '#FFFFFF' },
	{ key: 'amber', label: 'Amber', bg: '#F0B429', fg: '#3B2A00' },
	{ key: 'slate', label: 'Slate', bg: '#44546A', fg: '#FFFFFF' },
	{ key: 'green', label: 'Green', bg: '#2F6B2F', fg: '#FFFFFF' },
	{ key: 'blue', label: 'Blue', bg: '#1F5FA8', fg: '#FFFFFF' },
	{ key: 'purple', label: 'Purple', bg: '#6B3FA0', fg: '#FFFFFF' },
	{ key: 'orange', label: 'Orange', bg: '#A8480F', fg: '#FFFFFF' }
	// { key: 'brown', label: 'Brown', bg: '#574326', fg: '#FFFFFF' }
] as const;
export const PALETTE_KEYS: readonly string[] = PALETTE.map((p) => p.key);

export function paletteColors(key: string) {
	return PALETTE.find((p) => p.key === key) ?? PALETTE[0];
}
