import { describe, expect, it } from 'vitest';
import { assertSafeDetail } from './audit-guard';

describe('assertSafeDetail', () => {
	it('allows ordinary detail', () => {
		expect(() =>
			assertSafeDetail({ email: 'a@b.org', from: 'General Member', to: 'Board Member' })
		).not.toThrow();
	});

	it('rejects secret-looking keys, including camelCase and nested ones', () => {
		expect(() => assertSafeDetail({ password: 'x' })).toThrow();
		expect(() => assertSafeDetail({ resetToken: 'x' })).toThrow();
		expect(() => assertSafeDetail({ a: { backupCodes: ['1'] } })).toThrow();
		expect(() => assertSafeDetail([{ totp: '123456' }])).toThrow();
	});

	it('does not reject words that merely contain a secret word', () => {
		expect(() =>
			assertSafeDetail({ bypass: true, compass: 'north', tokenizer: 'n/a' })
		).not.toThrow();
	});
});
