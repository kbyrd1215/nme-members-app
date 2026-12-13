import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { guard, requireAnyPermission } from '#lib/server/authz/guard.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import { getDb } from '#lib/server/db/client.js';
import { DOCUMENT_PERMISSIONS } from '#lib/server/documents/permissions.js';
import { validateDocument } from '#lib/server/documents/rules.js';
import {
	deleteDocument,
	editDocument,
	getDocumentAdmin,
	listClassificationOptions,
	manageableKinds,
	setDocumentPublished
} from '#lib/server/documents/service.js';
import { isUuid } from '#lib/server/events/rules.js';
import { formString } from '#lib/server/forms.js';
import { DomainError } from '#lib/server/members/errors.js';
import { storageConfigured } from '#lib/server/storage/r2.js';

const NOTICES: Record<string, string> = {
	created: 'Saved as a draft. Publish it when it is ready for members.',
	saved: 'Saved.',
	published: 'Published. Members who may see this kind of document can now open it.',
	unpublished: 'Unpublished. Members can no longer see it.',
	version: 'The new version is now the current file.'
};

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const a = requireAnyPermission(locals, DOCUMENT_PERMISSIONS);
	if (!isUuid(params.id)) error(404, 'Document not found');
	const db = getDb();
	// A document of a kind this person does not manage looks exactly like a missing one.
	const d = await getDocumentAdmin(db, manageableKinds(a.permissions), params.id, {
		memberId: a.memberId,
		isAdmin: a.permissions.has('member.view_admin')
	});
	if (!d) error(404, 'Document not found');
	const key = url.searchParams.get('notice');
	return {
		d: {
			...d,
			versions: d.versions.map((v) => ({ ...v, uploadedAt: v.uploadedAt.toISOString() }))
		},
		classifications: d.kind === 'general' ? await listClassificationOptions(db) : [],
		storageReady: storageConfigured(),
		notice: key ? (NOTICES[key] ?? null) : null
	};
};

type Ev = RequestEvent<{ id: string }>;

function check(event: Ev) {
	if (!isUuid(event.params.id)) error(404, 'Document not found');
	return event.params.id;
}

// Each action holds at least one document permission (guard); the service then limits it to the kinds that person manages.
export const actions = {
	save: guard(DOCUMENT_PERMISSIONS, async (event: Ev, auth) => {
		const id = check(event);
		const f = await event.request.formData();
		const values = {
			kind: formString(f, 'kind'),
			title: formString(f, 'title'),
			documentDate: formString(f, 'documentDate'),
			description: formString(f, 'description'),
			restricted: formString(f, 'visibility') === 'restricted',
			classificationIds: f
				.getAll('classificationIds')
				.filter((x): x is string => typeof x === 'string')
		};
		const v = validateDocument(values);
		if (!v.ok) return fail(400, { message: v.message, values });
		try {
			await editDocument(
				getDb(),
				{ memberId: auth.memberId, ip: ipOf(event) },
				manageableKinds(auth.permissions),
				id,
				v.value
			);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values });
			throw e;
		}
		redirect(303, `/admin/documents/${id}?notice=saved`);
	}),

	publish: guard(DOCUMENT_PERMISSIONS, async (event: Ev, auth) => {
		const id = check(event);
		try {
			await setDocumentPublished(
				getDb(),
				{ memberId: auth.memberId, ip: ipOf(event) },
				manageableKinds(auth.permissions),
				id,
				true
			);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values: null });
			throw e;
		}
		redirect(303, `/admin/documents/${id}?notice=published`);
	}),

	unpublish: guard(DOCUMENT_PERMISSIONS, async (event: Ev, auth) => {
		const id = check(event);
		try {
			await setDocumentPublished(
				getDb(),
				{ memberId: auth.memberId, ip: ipOf(event) },
				manageableKinds(auth.permissions),
				id,
				false
			);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values: null });
			throw e;
		}
		redirect(303, `/admin/documents/${id}?notice=unpublished`);
	}),

	delete: guard(DOCUMENT_PERMISSIONS, async (event: Ev, auth) => {
		const id = check(event);
		try {
			await deleteDocument(
				getDb(),
				{ memberId: auth.memberId, ip: ipOf(event) },
				manageableKinds(auth.permissions),
				id
			);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message, values: null });
			throw e;
		}
		redirect(303, '/admin/documents?notice=deleted');
	})
} satisfies Actions;
