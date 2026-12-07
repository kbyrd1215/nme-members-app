import { describe, expect, it } from 'vitest';
import { clientIp } from './ip';

const h = (o: Record<string, string>) => new Headers(o);

describe('clientIp', () => {
	it('in production trusts only the Netlify header, ignoring a spoofed x-forwarded-for', () => {
		const headers = h({
			'x-nf-client-connection-ip': '198.51.100.7',
			'x-forwarded-for': '203.0.113.9, 198.51.100.7'
		});
		expect(clientIp(headers, true)).toBe('198.51.100.7');
	});
	it('in production returns null when the Netlify header is missing', () => {
		expect(clientIp(h({ 'x-forwarded-for': '203.0.113.9' }), true)).toBeNull();
	});
	it('in development uses the first x-forwarded-for value, then the socket address', () => {
		expect(clientIp(h({ 'x-forwarded-for': '203.0.113.9, 10.0.0.1' }), false)).toBe('203.0.113.9');
		expect(clientIp(h({}), false, () => '127.0.0.1')).toBe('127.0.0.1');
		expect(
			clientIp(h({}), false, () => {
				throw new Error('no address');
			})
		).toBeNull();
	});
});
