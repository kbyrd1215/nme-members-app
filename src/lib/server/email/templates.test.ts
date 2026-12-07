import { describe, expect, it } from 'vitest';
import { escapeHtml, invitationEmail, passwordResetEmail, securityNoticeEmail } from './templates';

describe('email templates', () => {
	it('escapes HTML in names and links', () => {
		expect(escapeHtml(`<b>"x"&'y'</b>`)).toBe('&lt;b&gt;&quot;x&quot;&amp;&#39;y&#39;&lt;/b&gt;');
		const m = invitationEmail('<script>alert(1)</script>', 'https://example.org/welcome/abc');
		expect(m.html).not.toContain('<script>');
	});
	it('states the link lifetimes agreed in the design', () => {
		expect(invitationEmail('Ann', 'https://x/y').text).toContain('72 hours');
		expect(passwordResetEmail('https://x/y').text).toContain('1 hour');
	});
	it('puts the link in the plain-text version', () => {
		expect(invitationEmail('Ann', 'https://x/y').text).toContain('https://x/y');
	});
	it('has a notice for every security event', () => {
		for (const k of [
			'lockout',
			'password_changed',
			'two_factor_on',
			'two_factor_off',
			'two_factor_reset',
			'activated'
		] as const) {
			expect(securityNoticeEmail(k).subject.length).toBeGreaterThan(5);
		}
	});
});
