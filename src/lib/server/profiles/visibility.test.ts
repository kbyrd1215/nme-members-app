import { describe, expect, it } from 'vitest';
import {
	DEFAULT_SETTINGS,
	visibleFields,
	type Settings,
	type VisibilityTarget
} from './visibility';

const viewer = { memberId: 'v' };
const target = (over: Partial<VisibilityTarget> = {}): VisibilityTarget => ({
	memberId: 't',
	status: 'active',
	anonymized: false,
	settings: DEFAULT_SETTINGS,
	...over
});
const all = (v: 'members' | 'private'): Settings => ({
	showEmail: v,
	showPhone: v,
	showAddress: v,
	showSocial: v
});

describe('visibleFields', () => {
	it('shows only name, classification and photo by default (everything private)', () => {
		const v = visibleFields(viewer, target());
		expect(v).toEqual({
			basic: true,
			email: false,
			phone: false,
			address: false,
			social: false,
			self: false
		});
	});
	it('shows each field only when that setting is “members”, independently', () => {
		const v = visibleFields(
			viewer,
			target({ settings: { ...DEFAULT_SETTINGS, showPhone: 'members' } })
		);
		expect(v).toMatchObject({ phone: true, email: false, address: false, social: false });
		const w = visibleFields(
			viewer,
			target({ settings: { ...DEFAULT_SETTINGS, showAddress: 'members' } })
		);
		expect(w).toMatchObject({ address: true, phone: false });
	});
	it('shows everything to the member themselves, whatever the settings or status', () => {
		for (const status of ['invited', 'active', 'deactivated'] as const) {
			for (const anonymized of [false, true]) {
				expect(
					visibleFields({ memberId: 't' }, target({ status, anonymized, settings: all('private') }))
				).toMatchObject({ email: true, phone: true, address: true, social: true, self: true });
			}
		}
	});
	it('shows nothing of invited or deactivated members to others, even if their settings are open', () => {
		expect(
			visibleFields(viewer, target({ status: 'invited', settings: all('members') }))
		).toBeNull();
		expect(
			visibleFields(viewer, target({ status: 'deactivated', settings: all('members') }))
		).toBeNull();
	});
	it('shows nothing of anonymized members to others, even if their settings are open', () => {
		expect(
			visibleFields(viewer, target({ anonymized: true, settings: all('members') }))
		).toBeNull();
	});
	it('treats an administrator viewer like any other viewer (the rule takes no role input)', () => {
		expect(visibleFields({ memberId: 'admin' }, target())).toMatchObject({
			phone: false,
			address: false
		});
	});
});
