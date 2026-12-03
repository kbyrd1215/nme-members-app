// Minimal TOTP (RFC 6238, SHA-1, 6 digits, 30 s) so the spike needs no extra package.
import { createHmac } from 'node:crypto';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Decode(input) {
	const clean = input.replace(/=+$/g, '').replace(/\s+/g, '').toUpperCase();
	let bits = 0;
	let value = 0;
	const out = [];
	for (const ch of clean) {
		const idx = ALPHABET.indexOf(ch);
		if (idx === -1) throw new Error('Invalid base32 character');
		value = (value << 5) | idx;
		bits += 5;
		if (bits >= 8) {
			out.push((value >>> (bits - 8)) & 0xff);
			bits -= 8;
		}
	}
	return Buffer.from(out);
}

export function totp(secretBase32, atMs = Date.now(), digits = 6, stepSeconds = 30) {
	const counter = Math.floor(atMs / 1000 / stepSeconds);
	const buf = Buffer.alloc(8);
	buf.writeBigUInt64BE(BigInt(counter));
	const hmac = createHmac('sha1', base32Decode(secretBase32)).update(buf).digest();
	const offset = hmac[hmac.length - 1] & 0x0f;
	const bin =
		((hmac[offset] & 0x7f) << 24) |
		(hmac[offset + 1] << 16) |
		(hmac[offset + 2] << 8) |
		hmac[offset + 3];
	return String(bin % 10 ** digits).padStart(digits, '0');
}
