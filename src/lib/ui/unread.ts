// Browser-safe helpers for the header notification indicator (kept out of $lib/server so pages can import them).

/** The accessible name of the header link. */
export function unreadLabel(n: number): string {
	return n <= 0 ? 'Notifications, none unread' : `Notifications, ${n} unread`;
}

/** What the small badge shows. */
export function unreadBadge(n: number): string {
	return n > 99 ? '99+' : String(n);
}
