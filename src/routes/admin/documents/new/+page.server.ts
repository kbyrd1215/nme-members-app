import type { PageServerLoad } from './$types';
import { requireAnyPermission } from '#lib/server/authz/guard.js';
import { getDb } from '#lib/server/db/client.js';
import { DOCUMENT_PERMISSIONS } from '#lib/server/documents/permissions.js';
import { listClassificationOptions, manageableKinds } from '#lib/server/documents/service.js';
import { clubToday } from '#lib/events/dates.js';
import { storageConfigured } from '#lib/server/storage/r2.js';

export const load: PageServerLoad = async ({ locals }) => {
	const a = requireAnyPermission(locals, DOCUMENT_PERMISSIONS);
	const kinds = manageableKinds(a.permissions);
	return {
		kinds,
		classifications: kinds.includes('general') ? await listClassificationOptions(getDb()) : [],
		today: clubToday(),
		storageReady: storageConfigured()
	};
};
