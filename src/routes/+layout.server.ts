import type { LayoutServerLoad } from './$types';
import { realName } from '#lib/server/members/display.js';

export const load: LayoutServerLoad = ({ locals }) => {
	const a = locals.auth;
	// On their own screens a member always sees their real name (S-03).
	return {
		me: a
			? {
					name: realName(a),
					canAdmin: a.permissions.has('member.view_admin'),
					canDirectory: a.sections.has('directory')
				}
			: null
	};
};
