import { describe, expect, it } from 'vitest';
import {
	diffKeys,
	isLockedRole,
	isTwoFactorLocked,
	slugify,
	uniqueKey,
	validateName,
	validateReason
} from './policy';

describe('access policy', () => {
	it('locks the System Administrator role and the two administrator 2FA flags', () => {
		expect(isLockedRole('system_administrator')).toBe(true);
		expect(isLockedRole('user_administrator')).toBe(false);
		expect(isTwoFactorLocked('user_administrator')).toBe(true);
		expect(isTwoFactorLocked('system_administrator')).toBe(true);
		expect(isTwoFactorLocked('treasurer')).toBe(false);
	});
	it('does not lock the Board Member classification flag', () => {
		expect(isTwoFactorLocked('board_member')).toBe(false);
	});
	it('makes keys from names', () => {
		expect(slugify('Cycling Club Captain!')).toBe('cycling_club_captain');
		expect(slugify('***')).toBe('item');
		expect(uniqueKey('a', ['a', 'a_2'])).toBe('a_3');
		expect(uniqueKey('b', ['a'])).toBe('b');
	});
	it('validates names and reasons', () => {
		expect(validateName('A')).not.toBeNull();
		expect(validateName('  Ok  ')).toBeNull();
		expect(validateName('x'.repeat(61))).not.toBeNull();
		expect(validateReason('abcd')).not.toBeNull();
		expect(validateReason('  abcd ')).not.toBeNull();
		expect(validateReason('Treasurer help')).toBeNull();
		expect(validateReason('x'.repeat(301))).not.toBeNull();
	});
	it('works out added and removed keys', () => {
		expect(diffKeys(['a', 'b'], ['b', 'c'])).toEqual({ added: ['c'], removed: ['a'] });
		expect(diffKeys(['a'], ['a'])).toEqual({ added: [], removed: [] });
	});
});
