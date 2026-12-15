import { formString } from '../forms.js';
import type { EntryInput, RaceInput } from './rules.js';

/** Reads the race form in one place so "add" and "save" accept exactly the same fields. */
export function readRaceForm(f: FormData): RaceInput {
	return {
		name: formString(f, 'name'),
		raceTypeId: formString(f, 'raceTypeId'),
		startsOn: formString(f, 'startsOn'),
		endsOn: formString(f, 'endsOn'),
		location: formString(f, 'location'),
		websiteUrl: formString(f, 'websiteUrl')
	};
}

export function readEntryForm(f: FormData): EntryInput {
	return {
		distance: formString(f, 'distance'),
		h: formString(f, 'h'),
		m: formString(f, 'm'),
		s: formString(f, 's'),
		result: formString(f, 'result'),
		comments: formString(f, 'comments')
	};
}
