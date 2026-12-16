// Browser-safe rules for race photographs (Phase 7c): the limits, and the size maths the browser uses before upload.
export const MAX_PHOTOS_PER_MEMBER = 10;
export const VIEW_MAX_PIXELS = 1600;
export const THUMB_MAX_PIXELS = 400;
export const MAX_VIEW_BYTES = 2 * 1024 * 1024;
export const MAX_THUMB_BYTES = 200 * 1024;
export const GALLERY_PAGE_SIZE = 24;

/** The size that fits inside max x max, keeping the shape. Never enlarges. */
export function fitWithin(
	width: number,
	height: number,
	max: number
): { width: number; height: number } {
	if (!(width > 0) || !(height > 0)) return { width: 1, height: 1 };
	const scale = Math.min(1, max / Math.max(width, height));
	return {
		width: Math.max(1, Math.round(width * scale)),
		height: Math.max(1, Math.round(height * scale))
	};
}

/** How many more pictures a member may add to a race. */
export const photosLeft = (have: number): number => Math.max(0, MAX_PHOTOS_PER_MEMBER - have);
