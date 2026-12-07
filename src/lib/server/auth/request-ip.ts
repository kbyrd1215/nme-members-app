import type { RequestEvent } from '@sveltejs/kit';
import { getConfig } from '../config.js';
import { clientIp } from './ip.js';

export function ipOf(event: RequestEvent): string | null {
	return clientIp(event.request.headers, getConfig().APP_ENV === 'production', () =>
		event.getClientAddress()
	);
}
