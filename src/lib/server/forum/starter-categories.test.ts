import { describe, expect, it } from 'vitest';
import { STARTER_CATEGORIES } from './starter-categories';
import { validateCategory } from './rules';

describe('starter categories (P8-01)', () => {
	it('are the four decided categories with unique keys and names', () => {
		expect(STARTER_CATEGORIES.map((c) => c.name)).toEqual([
			'General Discussion',
			'Training & Racing',
			'Volunteers & Events',
			'Board (private)'
		]);
		expect(new Set(STARTER_CATEGORIES.map((c) => c.key)).size).toBe(4);
	});
	it('are open to everyone except Board, which is limited to the Board Member classification', () => {
		for (const c of STARTER_CATEGORIES) {
			if (c.key === 'board') {
				expect(c.viewAll).toBe(false);
				expect(c.viewClassificationKeys).toEqual(['board_member']);
			} else {
				expect(c.viewAll).toBe(true);
			}
		}
	});
	it('pass the same validation an administrator’s form does', () => {
		for (const c of STARTER_CATEGORIES) {
			expect(
				validateCategory({
					name: c.name,
					description: c.description,
					sortOrder: String(c.sortOrder),
					viewAll: c.viewAll,
					viewClassificationIds: [],
					viewRoleIds: [],
					startRoleIds: [],
					moderateRoleIds: []
				}).ok
			).toBe(true);
		}
	});
});
