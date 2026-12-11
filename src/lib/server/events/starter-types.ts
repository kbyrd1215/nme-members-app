// The five starter event types (pure data, so tests need no database).
export const STARTER_EVENT_TYPES = [
	{ key: 'group_run', name: 'Group Run', shortLabel: 'RUN', color: 'teal', sortOrder: 10 },
	{ key: 'race', name: 'Race', shortLabel: 'RACE', color: 'burgundy', sortOrder: 20 },
	{ key: 'social', name: 'Social', shortLabel: 'SOC', color: 'amber', sortOrder: 30 },
	{ key: 'meeting', name: 'Meeting', shortLabel: 'MTG', color: 'slate', sortOrder: 40 },
	{ key: 'volunteer', name: 'Volunteer', shortLabel: 'VOL', color: 'green', sortOrder: 50 }
] as const;
