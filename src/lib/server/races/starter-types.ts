// The six starter race types (pure data, so tests need no database). Blue, orange and purple are the three palette colours
// the event types do not use; the others overlap with event colours, which is fine because a pill always shows its label.
export const STARTER_RACE_TYPES = [
	{ key: 'road', name: 'Road', shortLabel: 'ROAD', color: 'blue', sortOrder: 10 },
	{ key: 'trail', name: 'Trail', shortLabel: 'TRL', color: 'orange', sortOrder: 20 },
	{ key: 'triathlon', name: 'Triathlon', shortLabel: 'TRI', color: 'purple', sortOrder: 30 },
	{ key: 'track', name: 'Track', shortLabel: 'TRK', color: 'teal', sortOrder: 40 },
	{ key: 'bike', name: 'Bike', shortLabel: 'BIKE', color: 'green', sortOrder: 50 },
	{ key: 'other', name: 'Other', shortLabel: 'OTH', color: 'slate', sortOrder: 60 }
] as const;
