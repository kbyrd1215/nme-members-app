// Runs in the browser only. Draws the logo onto a canvas (dropping any embedded data), keeps transparency, and encodes PNG
// small enough for the limits. The server never receives the original.
import { LOGO_MAX_BYTES, logoSizes } from './limits.js';

function encode(bmp: ImageBitmap, width: number, height: number): Promise<Blob> {
	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext('2d');
	if (!ctx) throw new Error('no canvas');
	ctx.drawImage(bmp, 0, 0, width, height);
	return new Promise((res, rej) =>
		canvas.toBlob((b) => (b ? res(b) : rej(new Error('encode'))), 'image/png')
	);
}

export async function makeLogoPng(file: File): Promise<Blob> {
	const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
	try {
		for (const s of logoSizes(bmp.width, bmp.height)) {
			const b = await encode(bmp, s.width, s.height);
			if (b.size <= LOGO_MAX_BYTES) return b;
		}
		throw new Error('too large');
	} finally {
		bmp.close();
	}
}
