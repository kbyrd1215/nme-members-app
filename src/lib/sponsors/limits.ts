// Browser-safe limits and size maths for sponsors (Phase 9a). The server rules use the same numbers.
import { fitWithin } from '../races/photos.js';

export const NAME_MAX = 100;
export const DESCRIPTION_MAX = 1000;
export const NOTES_MAX = 500;
export const LOGO_MAX_PIXELS = 600;
export const LOGO_MAX_BYTES = 500 * 1024;
export const LOGO_CONTENT_TYPE = 'image/png';

/** The sizes the browser tries, largest first, until the PNG fits LOGO_MAX_BYTES. */
export function logoSizes(width: number, height: number): { width: number; height: number }[] {
	const out: { width: number; height: number }[] = [];
	let max = LOGO_MAX_PIXELS;
	for (let i = 0; i < 6; i++) {
		out.push(fitWithin(width, height, max));
		max = Math.round(max * 0.8);
	}
	return out;
}
