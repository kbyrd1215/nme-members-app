import { formString } from '../forms.js';
import type { EventInput } from './rules.js';

/** Reads the event form in one place so "create" and "save" accept exactly the same fields. */
export function readEventForm(f: FormData): EventInput {
	return {
		title: formString(f, 'title'),
		eventTypeId: formString(f, 'eventTypeId'),
		startsOn: formString(f, 'startsOn'),
		startTime: formString(f, 'startTime'),
		endsOn: formString(f, 'endsOn'),
		endTime: formString(f, 'endTime'),
		location: formString(f, 'location'),
		organizer: formString(f, 'organizer'),
		description: formString(f, 'description'),
		extraInfo: formString(f, 'extraInfo'),
		websiteUrl: formString(f, 'websiteUrl'),
		rsvpEnabled: f.get('rsvpEnabled') === 'on'
	};
}
