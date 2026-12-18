import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { guard, requirePermission } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { formString } from '#lib/server/forms.js';
import { readArticleForm } from '#lib/server/content/forms.js';
import { isUuid, validateArticle } from '#lib/server/content/rules.js';
import {
	authorChoices,
	deleteArticle,
	getArticleAdmin,
	saveArticle,
	setArticlePublished
} from '#lib/server/content/service.js';
import { adminCoverUrl } from '#lib/server/content/visible.js';
import { removeCover, setCoverAlt } from '#lib/server/content/cover.js';
import { DomainError } from '#lib/server/members/errors.js';
import { storageConfigured } from '#lib/server/storage/r2.js';
import { clubToday } from '#lib/events/dates.js';

const NOTICES: Record<string, string> = {
	created: 'Saved as a draft. Members cannot see it yet.',
	published: 'Published. Members can now read it.',
	saved: 'Saved.',
	unpublished: 'Unpublished. Members can no longer see it; the text is kept.',
	photoRemoved: 'Photograph removed.',
	photoAlt: 'Description saved.'
};

export const load: PageServerLoad = async ({ locals, params, url }) => {
	requirePermission(locals, 'content.manage');
	if (!isUuid(params.id)) error(404, 'Article not found');
	const db = getDb();
	const [a, authors] = await Promise.all([getArticleAdmin(db, params.id), authorChoices(db)]);
	if (!a) error(404, 'Article not found');
	const key = url.searchParams.get('notice');
	return {
		a: {
			id: a.id,
			kind: a.kind,
			published: a.state === 'published',
			title: a.title,
			excerpt: a.excerpt ?? '',
			body: a.body,
			authorId: a.authorId,
			publishedOn: a.publishedOn ?? '',
			links: a.links.map((l) => ({ label: l.label, url: l.url }))
		},
		authors,
		cover: {
			url: await adminCoverUrl(a.coverThumbKey),
			alt: a.coverAlt ?? '',
			has: !!a.coverViewKey
		},
		uploadsEnabled: storageConfigured(),
		today: clubToday(),
		notice: key ? (NOTICES[key] ?? null) : null
	};
};

type Ev = RequestEvent<{ id: string }>;
function check(event: Ev) {
	if (!isUuid(event.params.id)) error(404, 'Article not found');
	return event.params.id;
}

export const actions = {
	save: guard('content.manage', async (event: Ev, auth) => {
		const id = check(event);
		const db = getDb();
		const existing = await getArticleAdmin(db, id);
		if (!existing) error(404, 'Article not found');
		const f = await event.request.formData();
		const values = readArticleForm(f);
		const publish = formString(f, 'publish') === '1';
		const v = validateArticle(existing.kind, values, publish || existing.state === 'published');
		if (!v.ok) return fail(400, { message: v.message, values });
		try {
			await saveArticle(
				db,
				{ memberId: auth.memberId, ip: ipOf(event) },
				existing.kind,
				id,
				v.value,
				publish
			);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values });
			throw e;
		}
		redirect(
			303,
			`/admin/content/${id}?notice=${publish && existing.state !== 'published' ? 'published' : 'saved'}`
		);
	}),

	unpublish: guard('content.manage', async (event: Ev, auth) => {
		const id = check(event);
		try {
			await setArticlePublished(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, id, false);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values: null });
			throw e;
		}
		redirect(303, `/admin/content/${id}?notice=unpublished`);
	}),

	coverAlt: guard('content.manage', async (event: Ev, auth) => {
		const id = check(event);
		const f = await event.request.formData();
		try {
			await setCoverAlt(
				getDb(),
				{ memberId: auth.memberId, ip: ipOf(event) },
				id,
				formString(f, 'alt')
			);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values: null });
			throw e;
		}
		redirect(303, `/admin/content/${id}?notice=photoAlt`);
	}),

	removeCover: guard('content.manage', async (event: Ev, auth) => {
		const id = check(event);
		try {
			await removeCover(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, id);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values: null });
			throw e;
		}
		redirect(303, `/admin/content/${id}?notice=photoRemoved`);
	}),

	delete: guard('content.manage', async (event: Ev, auth) => {
		const id = check(event);
		const f = await event.request.formData();
		if (formString(f, 'confirm') !== 'yes')
			return fail(400, {
				message: 'Tick the box to confirm that you want to delete this article.',
				values: null
			});
		try {
			await deleteArticle(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, id);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values: null });
			throw e;
		}
		redirect(303, '/admin/content?notice=deleted');
	})
} satisfies Actions;
