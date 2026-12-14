// Pure rules for races and race types (Phase 7). No database here; tested in rules.test.ts.
import { PALETTE_KEYS } from '../../events/palette.js';

export const RACE_TYPE_NAME_MAX = 40;

export type Validation<T> = { ok: true; value: T } | { ok: false; message: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s: string): boolean => UUID.test(s);

function hasControlCharacters(s: string): boolean {
	for (const ch of s) {
		const c = ch.codePointAt(0) ?? 0;
		if (c < 32 || c === 127) return true;
	}
	return false;
}

const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();

// ============================================================ race types
export type RaceTypeInput = { name: string; shortLabel: string; color: string; sortOrder: string };
export type ValidRaceType = { name: string; shortLabel: string; color: string; sortOrder: number };

export function validateRaceType(input: RaceTypeInput): Validation<ValidRaceType> {
	const name = oneLine(input.name);
	if (!name) return { ok: false, message: 'Enter a name.' };
	if (name.length > RACE_TYPE_NAME_MAX)
		return { ok: false, message: `The name can be at most ${RACE_TYPE_NAME_MAX} characters.` };
	if (hasControlCharacters(name))
		return { ok: false, message: 'The name contains characters that are not allowed.' };
	const shortLabel = input.shortLabel.trim().toUpperCase();
	if (!/^[A-Z0-9]{2,4}$/.test(shortLabel))
		return { ok: false, message: 'The short label must be 2 to 4 letters or digits.' };
	if (!PALETTE_KEYS.includes(input.color))
		return { ok: false, message: 'Choose a colour from the list.' };
	const order = input.sortOrder.trim() === '' ? 0 : Number(input.sortOrder);
	if (!Number.isInteger(order) || order < 0 || order > 999)
		return { ok: false, message: 'The order must be a whole number from 0 to 999.' };
	return { ok: true, value: { name, shortLabel, color: input.color, sortOrder: order } };
}
