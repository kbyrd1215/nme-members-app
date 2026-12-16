// Runs in the browser only. Draws the picture onto a canvas, which drops all camera data (including GPS), applies the camera's
// rotation, and encodes JPEG. The server never receives the original.
import {
	fitWithin,
	MAX_THUMB_BYTES,
	MAX_VIEW_BYTES,
	THUMB_MAX_PIXELS,
	VIEW_MAX_PIXELS
} from './photos.js';

function encode(bmp: ImageBitmap, max: number, quality: number): Promise<Blob> {
	const { width, height } = fitWithin(bmp.width, bmp.height, max);
	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('no canvas');
	ctx.drawImage(bmp, 0, 0, width, height);
	return new Promise((res, rej) =>
		canvas.toBlob((b) => (b ? res(b) : rej(new Error('encode'))), 'image/jpeg', quality)
	);
}

/** Tries lower quality, then smaller sizes, until the picture fits the byte limit. */
async function fitBytes(bmp: ImageBitmap, startMax: number, limit: number): Promise<Blob> {
	let max = startMax;
	for (let round = 0; round < 4; round++) {
		for (const q of [0.85, 0.72, 0.6, 0.48]) {
			const b = await encode(bmp, max, q);
			if (b.size <= limit) return b;
		}
		max = Math.round(max * 0.8);
	}
	throw new Error('too large');
}

export async function makeRaceJpegs(file: File): Promise<{ view: Blob; thumb: Blob }> {
	const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
	try {
		const view = await fitBytes(bmp, VIEW_MAX_PIXELS, MAX_VIEW_BYTES);
		const thumb = await fitBytes(bmp, THUMB_MAX_PIXELS, MAX_THUMB_BYTES);
		return { view, thumb };
	} finally {
		bmp.close();
	}
}
