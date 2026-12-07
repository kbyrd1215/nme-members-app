import { describe, expect, it } from 'vitest';
import { validatePassword } from './password-policy';

describe('validatePassword', () => {
	it('rejects fewer than 12 characters', () => {
		expect(validatePassword('short pw 1')[0]).toMatch(/at least 12/);
	});
	it('accepts a long passphrase with no composition rules', () => {
		expect(validatePassword('purple tractor window sandwich')).toEqual([]);
		expect(validatePassword('alllowercaseletters')).toEqual([]);
	});
	it('rejects over 128 characters', () => {
		expect(validatePassword('a b c d '.repeat(20)).length).toBeGreaterThan(0);
	});
	it('rejects well-known passwords even when long enough', () => {
		expect(validatePassword('passwordpassword').length).toBeGreaterThan(0);
		expect(validatePassword('Password-Password').length).toBeGreaterThan(0);
		expect(validatePassword('qwertyuiop123').length).toBeGreaterThan(0);
	});
	it('rejects passwords with too few different characters', () => {
		expect(validatePassword('aaaabbbbaaaabbbb').length).toBeGreaterThan(0);
	});
	it('rejects club-name based passwords', () => {
		expect(validatePassword('NorthMississippiEndurance2027').length).toBeGreaterThan(0);
	});
	it('rejects a password containing the email name', () => {
		expect(
			validatePassword('johnsmith-blue-river', { email: 'johnsmith@example.org' }).length
		).toBeGreaterThan(0);
		expect(validatePassword('blue river kettle ocean', { email: 'johnsmith@example.org' })).toEqual(
			[]
		);
	});
});
