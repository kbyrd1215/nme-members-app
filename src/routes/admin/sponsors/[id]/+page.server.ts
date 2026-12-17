import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { guard, requirePermission } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { formString } from '#lib/server/forms.js';
import { DomainError } from '#lib/server/members/errors.js';
import { readSponsorForm } from '#lib/server/sponsors/forms.js';
import { isUuid, validateSponsor } from '#lib/server/sponsors/rules.js';
import {
	deleteSponsor,
	editSponsor,
	getSponsorAdmin,
	removeLogo,
	setSponsorHidden
} from '#lib/server/sponsors/service.js';
import { adminLogoUrl } from '#lib/server/sponsors/visible.js';
import { storageConfigured } from '#lib/server/storage/r2.js';

const NOTICES: Record<string, string> = {
	created: 'Sponsor added. You can add a logo below.',
	saved: 'Saved.',
	hidden: 'Hidden. Members can no longer see this sponsor.',
	shown: 'Shown to members again.',
	logo: 'Logo removed.'
};

export const load: PageServerLoad = async ({ locals, params, url }) => {
	requirePermission(locals, 'sponsor.manage');
	if (!isUuid(params.id)) error(404, 'Sponsor not found');
	const s = await getSponsorAdmin(getDb(), params.id);
	if (!s) error(404, 'Sponsor not found');
	const key = url.searchParams.get('notice');
	return {
		s: {
			id: s.id,
			name: s.name,
			description: s.description,
			websiteUrl: s.websiteUrl ?? '',
			notes: s.notes ?? '',
			hidden: s.hidden,
			hasLogo: s.logoKey !== null
		},
		logoUrl: await adminLogoUrl(s.logoKey),
		uploadsEnabled: storageConfigured(),
		notice: key ? (NOTICES[key] ?? null) : null
	};
};

type Ev = RequestEvent<{ id: string }>;
function check(event: Ev) {
	if (!isUuid(event.params.id)) error(404, 'Sponsor not found');
	return event.params.id;
}

export const actions = {
	save: guard('sponsor.manage', async (event: Ev, auth) => {
		const id = check(event);
		const values = readSponsorForm(await event.request.formData());
		const v = validateSponsor(values);
		if (!v.ok) return fail(400, { message: v.message, values });
		try {
			await editSponsor(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, id, v.value);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values });
			throw e;
		}
		redirect(303, `/admin/sponsors/${id}?notice=saved`);
	}),

	hide: guard('sponsor.manage', async (event: Ev, auth) => {
		const id = check(event);
		try {
			await setSponsorHidden(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, id, true);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values: null });
			throw e;
		}
		redirect(303, `/admin/sponsors/${id}?notice=hidden`);
	}),

	show: guard('sponsor.manage', async (event: Ev, auth) => {
		const id = check(event);
		try {
			await setSponsorHidden(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, id, false);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values: null });
			throw e;
		}
		redirect(303, `/admin/sponsors/${id}?notice=shown`);
	}),

	removeLogo: guard('sponsor.manage', async (event: Ev, auth) => {
		const id = check(event);
		try {
			await removeLogo(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, id);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values: null });
			throw e;
		}
		redirect(303, `/admin/sponsors/${id}?notice=logo`);
	}),

	delete: guard('sponsor.manage', async (event: Ev, auth) => {
		const id = check(event);
		const f = await event.request.formData();
		if (formString(f, 'confirm') !== 'yes')
			return fail(400, {
				message: 'Tick the box to confirm that you want to delete this sponsor.',
				values: null
			});
		try {
			await deleteSponsor(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, id);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values: null });
			throw e;
		}
		redirect(303, '/admin/sponsors?notice=deleted');
	})
} satisfies Actions;
