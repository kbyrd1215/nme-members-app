import { error } from '@sveltejs/kit';
import { getConfig } from '#lib/server/config.js';

// Phase 0 check: proves unexpected errors reach error_log. Only exists when APP_ENV=development.
export const GET = () => {
	if (getConfig().APP_ENV !== 'development') error(404, 'Not found');
	throw new Error('Phase 0 test error (intentional)');
};
