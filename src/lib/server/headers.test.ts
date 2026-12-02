import { describe, expect, it } from 'vitest';
import { securityHeaders } from './headers';

describe('securityHeaders', () => {
	it('always sets the basic protections', () => {
		const h = securityHeaders(false);
		expect(h['X-Content-Type-Options']).toBe('nosniff');
		expect(h['X-Frame-Options']).toBe('DENY');
		expect(h['Referrer-Policy']).toBeDefined();
	});

	it('sets HSTS only in production', () => {
		expect(securityHeaders(false)['Strict-Transport-Security']).toBeUndefined();
		expect(securityHeaders(true)['Strict-Transport-Security']).toMatch(/max-age=\d+/);
	});
});
