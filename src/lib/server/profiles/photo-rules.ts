// Pure rules for profile photographs. Tested in photo-rules.test.ts.
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
/** The browser shrinks and re-encodes every picture as JPEG before upload, so JPEG is the only type the server accepts. */
export const PHOTO_CONTENT_TYPE = 'image/jpeg';
export const TICKET_LIFETIME_SECONDS = 10 * 60;
export const VIEW_LIFETIME_SECONDS = 60 * 60;
export const MAX_OPEN_TICKETS = 5;

/** True when the first bytes are a JPEG start-of-image marker (FF D8 FF). The content type a client claims is not trusted. */
export function looksLikeJpeg(bytes: Uint8Array): boolean {
	return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

export const newPendingKey = (): string => `pending/${crypto.randomUUID()}`;
export const newPhotoKey = (): string => `photos/${crypto.randomUUID()}`;
const KEY = (prefix: string) =>
	new RegExp(`^${prefix}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`);
export const isPendingKey = (k: string): boolean => KEY('pending').test(k);
export const isPhotoKey = (k: string): boolean => KEY('photos').test(k);

/** For JSON endpoints: browsers always send Origin on a cross-origin POST; require it to match this site. */
export function isSameOrigin(originHeader: string | null, siteOrigin: string): boolean {
	return originHeader !== null && originHeader === siteOrigin;
}
