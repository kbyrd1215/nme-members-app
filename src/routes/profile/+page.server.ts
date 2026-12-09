import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { requireSignedIn } from '#lib/server/authz/guard.js';
import { getDb } from '#lib/server/db/client.js';
import { getOwnProfile } from '#lib/server/profiles/service.js';
import { signedPhotoUrl } from '#lib/server/profiles/photos.js';
import { formatJoinMonth } from '#lib/server/profiles/validation.js';

const NOTICES: Record<string, string> = { saved: 'Saved.' };

export const load: PageServerLoad = async ({ locals, url }) => {
	const a = requireSignedIn(locals);
	const me = await getOwnProfile(getDb(), a.memberId);
	if (!me) error(404, 'Profile not found');
	const p = me.profile;
	const key = url.searchParams.get('notice');
	return {
		notice: key ? (NOTICES[key] ?? null) : null,
		me: {
			photoUrl: await signedPhotoUrl(p.photoKey),
			firstName: me.firstName,
			lastName: me.lastName,
			email: me.email,
			classificationName: me.classificationName,
			joinedLabel: formatJoinMonth(me.joinedOn),
			phone: p.phone,
			address: [
				p.addressLine1,
				p.addressLine2,
				[p.city, p.region].filter(Boolean).join(', '),
				p.postalCode
			].filter((x): x is string => !!x),
			social: p.socialLinks,
			show: {
				email: p.showEmail,
				phone: p.showPhone,
				address: p.showAddress,
				social: p.showSocial
			},
			optIn: { email: p.optInEmail, phone: p.optInPhone, mail: p.optInMail }
		}
	};
};
