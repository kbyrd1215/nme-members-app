// The four starter categories (decision P8-01). Plain data; the seed creates only the ones that are missing.
export const STARTER_CATEGORIES = [
	{
		key: 'general',
		name: 'General Discussion',
		description: 'Anything club related.',
		sortOrder: 10,
		viewAll: true,
		viewClassificationKeys: [] as string[]
	},
	{
		key: 'training',
		name: 'Training & Racing',
		description: 'Training plans, races, gear and advice.',
		sortOrder: 20,
		viewAll: true,
		viewClassificationKeys: [] as string[]
	},
	{
		key: 'volunteers',
		name: 'Volunteers & Events',
		description: 'Volunteering, club events and logistics.',
		sortOrder: 30,
		viewAll: true,
		viewClassificationKeys: [] as string[]
	},
	{
		key: 'board',
		name: 'Board (private)',
		description: 'Board members only.',
		sortOrder: 40,
		viewAll: false,
		viewClassificationKeys: ['board_member']
	}
] as const;
/** Every starter category is moderated by this role (it only takes effect for a moderator who can also view the category). */
export const STARTER_MODERATOR_ROLE_KEY = 'forum_moderator';
