import { formString } from '../forms.js';
import type { CategoryInput } from './rules.js';

const strings = (f: FormData, name: string) =>
	f.getAll(name).filter((x): x is string => typeof x === 'string');

/** Reads the category form in one place so "add" and "save" accept exactly the same fields. */
export function readCategoryForm(f: FormData): CategoryInput {
	return {
		name: formString(f, 'name'),
		description: formString(f, 'description'),
		sortOrder: formString(f, 'sortOrder'),
		viewAll: formString(f, 'visibility') === 'all',
		viewClassificationIds: strings(f, 'viewClassificationIds'),
		viewRoleIds: strings(f, 'viewRoleIds'),
		startRoleIds: strings(f, 'startRoleIds'),
		moderateRoleIds: strings(f, 'moderateRoleIds')
	};
}
