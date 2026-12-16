import { describe, expect, it } from 'vitest';
import { categoryAccess, type CategoryRules } from './access';

const GEN = 'class-general';
const BOARD = 'class-board';
const MOD = 'role-mod';
const ADMIN = 'role-admin';
const EDITOR = 'role-editor';
const viewer = (classificationId: string, ...roles: string[]) => ({
	classificationId,
	roleIds: new Set(roles)
});
const rules = (r: Partial<CategoryRules>): CategoryRules => ({
	viewAll: false,
	viewClassificationIds: [],
	viewRoleIds: [],
	startRoleIds: [],
	moderateRoleIds: [],
	...r
});

describe('categoryAccess: viewing', () => {
	it('denies everyone when nothing is set', () => {
		expect(categoryAccess(viewer(GEN), rules({})).canView).toBe(false);
		expect(categoryAccess(viewer(BOARD, ADMIN), rules({})).canView).toBe(false);
	});
	it('lets everyone view when the switch is on', () => {
		expect(categoryAccess(viewer(GEN), rules({ viewAll: true })).canView).toBe(true);
	});
	it('views by classification', () => {
		const r = rules({ viewClassificationIds: [BOARD] });
		expect(categoryAccess(viewer(BOARD), r).canView).toBe(true);
		expect(categoryAccess(viewer(GEN), r).canView).toBe(false);
	});
	it('views by role', () => {
		const r = rules({ viewRoleIds: [EDITOR] });
		expect(categoryAccess(viewer(GEN, EDITOR), r).canView).toBe(true);
		expect(categoryAccess(viewer(GEN, MOD), r).canView).toBe(false);
	});
	it('a classification or a role is enough (either one)', () => {
		const r = rules({ viewClassificationIds: [BOARD], viewRoleIds: [EDITOR] });
		expect(categoryAccess(viewer(BOARD), r).canView).toBe(true);
		expect(categoryAccess(viewer(GEN, EDITOR), r).canView).toBe(true);
		expect(categoryAccess(viewer(GEN), r).canView).toBe(false);
	});
});

describe('categoryAccess: starting discussions', () => {
	it('anyone who can view may start when no role is listed', () => {
		const a = categoryAccess(viewer(GEN), rules({ viewAll: true }));
		expect(a.canStart).toBe(true);
	});
	it('only the listed roles may start when some are listed', () => {
		const r = rules({ viewAll: true, startRoleIds: [EDITOR] });
		expect(categoryAccess(viewer(GEN), r).canStart).toBe(false);
		expect(categoryAccess(viewer(GEN, EDITOR), r).canStart).toBe(true);
	});
	it('nobody can start where they cannot view, even with a listed role', () => {
		const r = rules({ viewClassificationIds: [BOARD], startRoleIds: [EDITOR] });
		const a = categoryAccess(viewer(GEN, EDITOR), r);
		expect(a).toEqual({ canView: false, canStart: false, canModerate: false });
	});
});

describe('categoryAccess: moderating', () => {
	it('needs a listed role', () => {
		const r = rules({ viewAll: true, moderateRoleIds: [MOD] });
		expect(categoryAccess(viewer(GEN, MOD), r).canModerate).toBe(true);
		expect(categoryAccess(viewer(GEN), r).canModerate).toBe(false);
		expect(categoryAccess(viewer(GEN, EDITOR), r).canModerate).toBe(false);
	});
	it('the Board example: a Forum Moderator who is not a Board Member gets nothing from a private category', () => {
		const board = rules({ viewClassificationIds: [BOARD], moderateRoleIds: [MOD] });
		expect(categoryAccess(viewer(GEN, MOD), board)).toEqual({
			canView: false,
			canStart: false,
			canModerate: false
		});
		expect(categoryAccess(viewer(BOARD, MOD), board)).toEqual({
			canView: true,
			canStart: true,
			canModerate: true
		});
		expect(categoryAccess(viewer(BOARD), board).canModerate).toBe(false);
	});
	it('a system administrator role gets no automatic access', () => {
		const board = rules({ viewClassificationIds: [BOARD], moderateRoleIds: [MOD] });
		expect(categoryAccess(viewer(GEN, ADMIN), board).canView).toBe(false);
	});
});
