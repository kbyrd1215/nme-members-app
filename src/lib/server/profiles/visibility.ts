// The ONLY place that decides which parts of a member another member may see (REQ-PROFILE-006 to 009, REQ-PRIV-002).
// The profile pages, the directory cards and every later feature that shows a member must call visibleFields().
// Pure (no database, no SvelteKit), so it is unit tested as a table. Fields that are not visible are removed on the
// server and never sent to the browser (REQ-SEC-005).
import type { Visibility } from '../db/identity-schema.js';

export type Settings = {
	showEmail: Visibility;
	showPhone: Visibility;
	showAddress: Visibility;
	showSocial: Visibility;
};
export type VisibilityTarget = {
	memberId: string;
	status: 'invited' | 'active' | 'deactivated';
	anonymized: boolean;
	settings: Settings;
};
export type VisibilityViewer = { memberId: string };

export type Visible = {
	/** Name, classification and photograph: always visible to active members. */
	basic: true;
	email: boolean;
	phone: boolean;
	address: boolean;
	social: boolean;
	/** True when the viewer is looking at their own data. */
	self: boolean;
};

/** Returns what the viewer may see, or null when the member must not be shown at all. */
export function visibleFields(viewer: VisibilityViewer, target: VisibilityTarget): Visible | null {
	if (viewer.memberId === target.memberId)
		return { basic: true, email: true, phone: true, address: true, social: true, self: true };
	if (target.status !== 'active') return null;
	if (target.anonymized) return null;
	const s = target.settings;
	return {
		basic: true,
		email: s.showEmail === 'members',
		phone: s.showPhone === 'members',
		address: s.showAddress === 'members',
		social: s.showSocial === 'members',
		self: false
	};
}

export const DEFAULT_SETTINGS: Settings = {
	showEmail: 'private',
	showPhone: 'private',
	showAddress: 'private',
	showSocial: 'private'
};

export function isVisibility(v: string): v is Visibility {
	return v === 'members' || v === 'private';
}
