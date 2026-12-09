import { describe, expect, it } from 'vitest';
import {
	isPendingKey,
	isPhotoKey,
	isSameOrigin,
	looksLikeJpeg,
	MAX_PHOTO_BYTES,
	newPendingKey,
	newPhotoKey
} from './photo-rules';

describe('looksLikeJpeg', () => {
	it('accepts a JPEG start marker', () =>
		expect(looksLikeJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(true));
	it('rejects PNG, GIF, text and short input', () => {
		expect(looksLikeJpeg(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe(false);
		expect(looksLikeJpeg(new Uint8Array([0x47, 0x49, 0x46]))).toBe(false);
		expect(looksLikeJpeg(new TextEncoder().encode('<svg'))).toBe(false);
		expect(looksLikeJpeg(new Uint8Array([0xff, 0xd8]))).toBe(false);
		expect(looksLikeJpeg(new Uint8Array([]))).toBe(false);
	});
});

describe('keys', () => {
	it('generates recognisable, random keys', () => {
		const a = newPendingKey();
		const b = newPhotoKey();
		expect(isPendingKey(a)).toBe(true);
		expect(isPhotoKey(b)).toBe(true);
		expect(isPhotoKey(a)).toBe(false);
		expect(newPhotoKey()).not.toBe(b);
	});
	it('rejects path tricks', () => {
		expect(isPhotoKey('photos/../secret')).toBe(false);
		expect(isPendingKey('pending/abc')).toBe(false);
		expect(isPhotoKey('photos/00000000-0000-0000-0000-000000000000/x')).toBe(false);
	});
});

describe('limits and origin', () => {
	it('limit is 2 MB', () => expect(MAX_PHOTO_BYTES).toBe(2097152));
	it('same-origin check requires an exact Origin match', () => {
		expect(isSameOrigin('https://members.example.org', 'https://members.example.org')).toBe(true);
		expect(isSameOrigin(null, 'https://members.example.org')).toBe(false);
		expect(isSameOrigin('https://evil.example', 'https://members.example.org')).toBe(false);
	});
});
