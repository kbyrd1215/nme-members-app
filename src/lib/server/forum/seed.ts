// Adds the starter forum categories that are missing. Idempotent: a category is created (with its access rows) only when its
// key does not exist yet, so renaming, re-ordering, changing access or retiring one is never undone by a re-run. npm run db:seed
import { eq, inArray } from 'drizzle-orm';
import type { NeonDatabase } from 'drizzle-orm/neon-serverless';
import {
	classification,
	forumCategory,
	forumCategoryClassification,
	forumCategoryRole,
	role
} from '../db/identity-schema.js';
import { STARTER_CATEGORIES, STARTER_MODERATOR_ROLE_KEY } from './starter-categories.js';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function seedForumCategories(db: NeonDatabase<any>): Promise<void> {
	const [moderator] = await db
		.select({ id: role.id })
		.from(role)
		.where(eq(role.key, STARTER_MODERATOR_ROLE_KEY))
		.limit(1);
	const classes = await db
		.select({ id: classification.id, key: classification.key })
		.from(classification)
		.where(inArray(classification.key, ['general_member', 'board_member']));
	for (const c of STARTER_CATEGORIES) {
		const [made] = await db
			.insert(forumCategory)
			.values({
				key: c.key,
				name: c.name,
				description: c.description,
				viewAll: c.viewAll,
				sortOrder: c.sortOrder
			})
			.onConflictDoNothing()
			.returning({ id: forumCategory.id });
		if (!made) continue;
		const wanted = classes.filter((k) =>
			(c.viewClassificationKeys as readonly string[]).includes(k.key)
		);
		if (wanted.length)
			await db
				.insert(forumCategoryClassification)
				.values(wanted.map((k) => ({ categoryId: made.id, classificationId: k.id })));
		if (moderator)
			await db
				.insert(forumCategoryRole)
				.values({ categoryId: made.id, roleId: moderator.id, kind: 'moderate' });
	}
}
