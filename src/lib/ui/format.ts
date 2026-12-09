/** One date format for the whole app, fixed to the club's time zone so the server and the browser always agree. */
export function formatWhen(iso: string): string {
	return new Date(iso).toLocaleString('en-US', {
		timeZone: 'America/Chicago',
		dateStyle: 'medium',
		timeStyle: 'short'
	});
}
