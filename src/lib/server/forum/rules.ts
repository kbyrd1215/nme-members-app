// Pure validation for forum categories (Phase 8a). Tested in rules.test.ts.
export const CATEGORY_NAME_MAX = 60;
export const CATEGORY_DESCRIPTION_MAX = 200;

export type Validation<T> = { ok: true; value: T } | { ok: false; message: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s: string): boolean => UUID.test(s);

function hasControlCharacters(s: string): boolean {
	for (const ch of s) {
		const c = ch.codePointAt(0) ?? 0;
		if (c < 32 || c === 127) return true;
	}
	return false;
}

const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();

export type CategoryInput = {
	name: string;
	description: string;
	sortOrder: string;
	viewAll: boolean;
	viewClassificationIds: readonly string[];
	viewRoleIds: readonly string[];
	startRoleIds: readonly string[];
	moderateRoleIds: readonly string[];
};
export type ValidCategory = {
	name: string;
	description: string | null;
	sortOrder: number;
	viewAll: boolean;
	viewClassificationIds: string[];
	viewRoleIds: string[];
	startRoleIds: string[];
	moderateRoleIds: string[];
};

/** Keeps each id once, in order; false when something is not an id (a hand-built request). */
function ids(list: readonly string[]): string[] | null {
	const out: string[] = [];
	for (const x of list) {
		if (!isUuid(x)) return null;
		if (!out.includes(x)) out.push(x);
	}
	return out;
}

export function validateCategory(input: CategoryInput): Validation<ValidCategory> {
	const name = oneLine(input.name);
	if (!name) return { ok: false, message: 'Enter a name.' };
	if (name.length > CATEGORY_NAME_MAX)
		return { ok: false, message: `The name can be at most ${CATEGORY_NAME_MAX} characters.` };
	const description = oneLine(input.description);
	if (description.length > CATEGORY_DESCRIPTION_MAX)
		return {
			ok: false,
			message: `The description can be at most ${CATEGORY_DESCRIPTION_MAX} characters.`
		};
	if (hasControlCharacters(name) || hasControlCharacters(description))
		return { ok: false, message: 'Some text contains characters that are not allowed.' };
	const order = input.sortOrder.trim() === '' ? 0 : Number(input.sortOrder);
	if (!Number.isInteger(order) || order < 0 || order > 999)
		return { ok: false, message: 'The order must be a whole number from 0 to 999.' };
	const viewClassificationIds = ids(input.viewClassificationIds);
	const viewRoleIds = ids(input.viewRoleIds);
	const startRoleIds = ids(input.startRoleIds);
	const moderateRoleIds = ids(input.moderateRoleIds);
	if (!viewClassificationIds || !viewRoleIds || !startRoleIds || !moderateRoleIds)
		return { ok: false, message: 'Choose classifications and roles from the lists.' };
	// A category nobody can view is allowed (it is how a category is parked), but a viewing list and the "everyone" switch together make no sense.
	if (input.viewAll && (viewClassificationIds.length > 0 || viewRoleIds.length > 0))
		return {
			ok: false,
			message:
				'Either let everyone view the category, or choose the classifications and roles that may view it, not both.'
		};
	return {
		ok: true,
		value: {
			name,
			description: description === '' ? null : description,
			sortOrder: order,
			viewAll: input.viewAll,
			viewClassificationIds,
			viewRoleIds,
			startRoleIds,
			moderateRoleIds
		}
	};
}

/** One line for the administration list: who may view. Names come from the caller so this stays pure. */
export function viewSummary(c: {
	viewAll: boolean;
	classificationNames: readonly string[];
	roleNames: readonly string[];
}): string {
	if (c.viewAll) return 'Everyone who can open the forum';
	const parts = [
		...c.classificationNames.map((n) => `${n} members`),
		...c.roleNames.map((n) => `${n} role`)
	];
	return parts.length ? parts.join(', ') : 'Nobody (not visible to any member)';
}
