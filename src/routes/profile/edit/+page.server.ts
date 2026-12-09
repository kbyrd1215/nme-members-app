import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { requireSignedIn } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { formString } from '#lib/server/forms.js';
import { DomainError } from '#lib/server/members/errors.js';
import {
	getOwnProfile,
	saveDetails,
	saveOptIns,
	saveVisibility
} from '#lib/server/profiles/service.js';
import { removeOwnPhoto, signedPhotoUrl } from '#lib/server/profiles/photos.js';
import { storageConfigured } from '#lib/server/storage/r2.js';
import { MAX_SOCIAL_LINKS } from '#lib/server/profiles/validation.js';
import { isVisibility } from '#lib/server/profiles/visibility.js';

const NOTICES: Record<string, string> = {
	details: 'Your details were saved.',
	privacy: 'Your privacy choices were saved.',
	optins: 'Your contact permissions were saved.',
	'photo-removed': 'Your photograph was removed.'
};

export const load: PageServerLoad = async ({ locals, url }) => {
	// The member is always the signed-in member. No member id is read from the URL or from any form field.
	const a = requireSignedIn(locals);
	const me = await getOwnProfile(getDb(), a.memberId);
	if (!me) error(404, 'Profile not found');
	const p = me.profile;
	const key = url.searchParams.get('notice');
	return {
		notice: key ? (NOTICES[key] ?? null) : null,
		maxLinks: MAX_SOCIAL_LINKS,
		photosEnabled: storageConfigured(),
		photoUrl: await signedPhotoUrl(p.photoKey),
		me: {
			firstName: me.firstName,
			lastName: me.lastName,
			email: me.email,
			phone: p.phone ?? '',
			address: {
				line1: p.addressLine1 ?? '',
				line2: p.addressLine2 ?? '',
				city: p.city ?? '',
				region: p.region ?? '',
				postalCode: p.postalCode ?? ''
			},
			links: p.socialLinks,
			show: {
				email: p.showEmail,
				phone: p.showPhone,
				address: p.showAddress,
				social: p.showSocial
			},
			optIn: { email: p.optInEmail, phone: p.optInPhone, mail: p.optInMail },
			hasPhone: p.phone !== null,
			hasAddress: !!p.addressLine1 && !!p.city
		}
	};
};

const actor = (event: RequestEvent, memberId: string) => ({ memberId, ip: ipOf(event) });

export const actions = {
	details: async (event) => {
		const auth = requireSignedIn(event.locals);
		const f = await event.request.formData();
		const values = {
			phone: formString(f, 'phone'),
			address: {
				line1: formString(f, 'line1'),
				line2: formString(f, 'line2'),
				city: formString(f, 'city'),
				region: formString(f, 'region'),
				postalCode: formString(f, 'postalCode')
			},
			links: Array.from({ length: MAX_SOCIAL_LINKS + 1 }, (_, i) => ({
				label: formString(f, `label${i}`),
				url: formString(f, `url${i}`)
			}))
		};
		try {
			await saveDetails(getDb(), actor(event, auth.memberId), values);
		} catch (e) {
			if (e instanceof DomainError)
				return fail(400, { section: 'details', message: e.message, values });
			throw e;
		}
		redirect(303, '/profile/edit?notice=details');
	},

	privacy: async (event) => {
		const auth = requireSignedIn(event.locals);
		const f = await event.request.formData();
		const pick = (name: string) => {
			const v = formString(f, name);
			return isVisibility(v) ? v : 'private';
		};
		try {
			await saveVisibility(getDb(), actor(event, auth.memberId), {
				showEmail: pick('showEmail'),
				showPhone: pick('showPhone'),
				showAddress: pick('showAddress'),
				showSocial: pick('showSocial')
			});
		} catch (e) {
			if (e instanceof DomainError)
				return fail(400, { section: 'privacy', message: e.message, values: null });
			throw e;
		}
		redirect(303, '/profile/edit?notice=privacy');
	},

	removePhoto: async (event) => {
		const auth = requireSignedIn(event.locals);
		await removeOwnPhoto(getDb(), actor(event, auth.memberId));
		redirect(303, '/profile/edit?notice=photo-removed');
	},

	optins: async (event) => {
		const auth = requireSignedIn(event.locals);
		const f = await event.request.formData();
		try {
			await saveOptIns(getDb(), actor(event, auth.memberId), {
				email: f.get('optInEmail') === 'on',
				phone: f.get('optInPhone') === 'on',
				mail: f.get('optInMail') === 'on'
			});
		} catch (e) {
			if (e instanceof DomainError)
				return fail(400, { section: 'optins', message: e.message, values: null });
			throw e;
		}
		redirect(303, '/profile/edit?notice=optins');
	}
} satisfies Actions;
