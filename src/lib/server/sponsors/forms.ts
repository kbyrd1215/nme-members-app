import { formString } from '../forms.js';
import type { SponsorInput } from './rules.js';

/** Reads the sponsor form in one place so "add" and "save" accept exactly the same fields. */
export function readSponsorForm(f: FormData): SponsorInput {
	return {
		name: formString(f, 'name'),
		description: formString(f, 'description'),
		websiteUrl: formString(f, 'websiteUrl'),
		notes: formString(f, 'notes')
	};
}
