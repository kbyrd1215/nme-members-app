// File rules for uploaded documents (Phase 6). Pure and browser-safe, so the upload form and the server agree.
export const MAX_DOCUMENT_BYTES = 25 * 1024 * 1024;
export const MAX_FILE_NAME = 150;

/** Allowed types. The extension decides the type; the file's first bytes must then match (see signatureMatches). */
export const ALLOWED_TYPES: Record<string, string> = {
	pdf: 'application/pdf',
	docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
	xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
};

export const ACCEPT_ATTRIBUTE = '.pdf,.docx,.xlsx';

export function extensionOf(name: string): string {
	const base = name.slice(Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\')) + 1);
	const i = base.lastIndexOf('.');
	return i <= 0 ? '' : base.slice(i + 1).toLowerCase();
}

export const contentTypeForName = (name: string): string | null =>
	ALLOWED_TYPES[extensionOf(name)] ?? null;

/** True when the first bytes fit the extension: %PDF- for PDF, the zip signature PK for Word and Excel. */
export function signatureMatches(ext: string, bytes: Uint8Array): boolean {
	if (ext === 'pdf')
		return (
			bytes.length >= 5 &&
			bytes[0] === 0x25 &&
			bytes[1] === 0x50 &&
			bytes[2] === 0x44 &&
			bytes[3] === 0x46 &&
			bytes[4] === 0x2d
		);
	if (ext === 'docx' || ext === 'xlsx')
		return (
			bytes.length >= 4 &&
			bytes[0] === 0x50 &&
			bytes[1] === 0x4b &&
			(bytes[2] === 0x03 || bytes[2] === 0x05) &&
			(bytes[3] === 0x04 || bytes[3] === 0x06)
		);
	return false;
}

/** Bytes the server reads to check the signature. */
export const SIGNATURE_BYTES = 8;

const FORBIDDEN = new Set(['"', '<', '>', ':', '|', '?', '*', '\\', '/', ';']);

/**
 * A safe display and download name: no folders, control characters, quotes or characters that are special in file names;
 * at most MAX_FILE_NAME characters with the extension kept. Falls back to "document" plus the extension.
 */
export function cleanFileName(name: string): string {
	const base = name.slice(Math.max(name.lastIndexOf('/'), name.lastIndexOf('\\')) + 1);
	let out = '';
	for (const ch of base) {
		const c = ch.codePointAt(0) ?? 0;
		if (c < 32 || c === 127 || FORBIDDEN.has(ch)) out += ' ';
		else out += ch;
	}
	out = out.replace(/\s+/g, ' ').trim();
	const ext = extensionOf(out);
	let stem = ext ? out.slice(0, out.length - ext.length - 1) : out;
	stem = stem.trim().replace(/^\.+/, '');
	const room = MAX_FILE_NAME - (ext ? ext.length + 1 : 0);
	if (stem.length > room) stem = stem.slice(0, room).trim();
	if (!stem) stem = 'document';
	return ext ? `${stem}.${ext}` : stem;
}

export function formatSize(bytes: number): string {
	if (bytes < 1024) return `${bytes} bytes`;
	if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
	return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const FILE_TYPE_LABELS: Record<string, string> = { pdf: 'PDF', docx: 'Word', xlsx: 'Excel' };

/**
 * Content-Disposition for a download or an in-browser view. Gives an ASCII fallback name and the full name in the
 * RFC 5987 form (tested in files.test.ts; confirmed to work with R2 in the SP-6 spike).
 */
export function contentDisposition(fileName: string, inline: boolean): string {
	const clean = cleanFileName(fileName);
	let ascii = '';
	for (const ch of clean) {
		const c = ch.codePointAt(0) ?? 0;
		ascii += c < 32 || c > 126 || ch === '"' || ch === '\\' || ch === '%' ? '_' : ch;
	}
	const encoded = encodeURIComponent(clean).replace(
		/['()*]/g,
		(m) => `%${m.charCodeAt(0).toString(16).toUpperCase()}`
	);
	return `${inline ? 'inline' : 'attachment'}; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

export const DOWNLOAD_LIFETIME_SECONDS = 60;
