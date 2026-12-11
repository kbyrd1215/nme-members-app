// Shape of the event form, shared by the new and edit screens (browser-safe).
export type EventFormValues = {
	title: string;
	eventTypeId: string;
	startsOn: string;
	startTime: string;
	endsOn: string;
	endTime: string;
	location: string;
	organizer: string;
	description: string;
	extraInfo: string;
	websiteUrl: string;
	rsvpEnabled: boolean;
};

export const emptyEventForm = (eventTypeId = ''): EventFormValues => ({
	title: '',
	eventTypeId,
	startsOn: '',
	startTime: '',
	endsOn: '',
	endTime: '',
	location: '',
	organizer: '',
	description: '',
	extraInfo: '',
	websiteUrl: '',
	rsvpEnabled: false
});
