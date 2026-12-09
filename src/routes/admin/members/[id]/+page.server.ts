import { error, fail, redirect, type RequestEvent } from '@sveltejs/kit';
import { z } from 'zod';
import type { Actions, PageServerLoad } from './$types';
import { guard, requirePermission } from '#lib/server/authz/guard.js';
import { canManageRole } from '#lib/server/authz/rules.js';
import { ipOf } from '#lib/server/auth/request-ip.js';
import type { AuthContext } from '#lib/server/auth/session.js';
import { getDb } from '#lib/server/db/client.js';
import { formString } from '#lib/server/forms.js';
import { DomainError } from '#lib/server/members/errors.js';
import * as svc from '#lib/server/members/service.js';
import * as access from '#lib/server/access/service.js';
import { getAdminContact } from '#lib/server/profiles/service.js';
import { getPhotoKey, removePhotoByAdmin, signedPhotoUrl } from '#lib/server/profiles/photos.js';

const NOTICES: Record<string, string> = {
	created: 'Member created and invitation sent.',
	'created-noemail':
		'Member created, but the invitation email could not be sent. Use "Resend invitation".',
	saved: 'Saved.',
	'invite-sent': 'A new invitation was sent. Earlier links no longer work.',
	'invite-failed':
		'The invitation was created but the email could not be sent. Try again in a few minutes.',
	deactivated: 'Member deactivated and signed out everywhere.',
	reactivated:
		'Member reactivated. An email with a link to choose a password was sent (valid 1 hour).',
	'2fa-reset': 'Two-factor setup reset. The member was signed out and will set it up again.',
	anonymized: 'This member now appears as “Anonymous member” to other members.',
	'anonymity-removed': 'This member is shown under their own name again.',
	'exception-granted': 'Exception recorded.',
	'exception-removed': 'Exception removed.',
	'join-date-saved': 'Join date saved.',
	'photo-removed': 'Photograph removed.'
};

export const load: PageServerLoad = async ({ locals, params, url }) => {
	const a = requirePermission(locals, 'member.view_admin');
	const db = getDb();
	const m = await svc.getMember(db, params.id);
	if (!m) error(404, 'Member not found');
	const [roles, classifications, hasHistory, effective, allSections] = await Promise.all([
		svc.listRolesWithPermissions(db),
		svc.listClassifications(db),
		svc.memberHasHistory(db, m),
		access.explainAccess(db, m.id),
		access.listSections(db)
	]);
	const p = a.permissions;
	const photoUrl = await signedPhotoUrl(await getPhotoKey(db, m.id));
	const contact = p.has('member.view_private_contact') ? await getAdminContact(db, m.id) : null;
	const key = url.searchParams.get('notice');
	return {
		notice: key ? (NOTICES[key] ?? null) : null,
		member: {
			id: m.id,
			firstName: m.firstName,
			lastName: m.lastName,
			email: m.email,
			status: m.status,
			anonymized: m.anonymizedAt !== null,
			classificationKey: m.classificationKey,
			roleKeys: m.roleKeys,
			twoFactorEnabled: m.twoFactorEnabled === true,
			createdAt: m.createdAt.toISOString(),
			activatedAt: m.activatedAt?.toISOString() ?? null,
			joinedOn: m.joinedOn,
			hasHistory
		},
		contact,
		photoUrl,
		isSelf: m.id === a.memberId,
		effective: effective && {
			classification: effective.classification,
			roles: effective.roles,
			permissionKeys: effective.permissionKeys,
			sections: effective.sections,
			exceptions: effective.exceptions.map((e) => ({ ...e, grantedAt: e.grantedAt.toISOString() }))
		},
		// Only sections the admin can open themselves, and that are not already open to this member through the classification.
		grantable: allSections
			.filter(
				(s) => a.sections.has(s.key) && !effective?.sections.some((x) => x.key === s.key && x.open)
			)
			.map((s) => ({ key: s.key, name: s.name })),
		classifications: classifications.map((c) => ({ key: c.key, name: c.name })),
		roles: roles.map((r) => ({
			key: r.key,
			name: r.name,
			assignable: p.has('member.assign_role') && canManageRole(p, r.permissionKeys)
		})),
		can: {
			edit: p.has('member.edit'),
			classify: p.has('member.assign_classification'),
			assignRole: p.has('member.assign_role'),
			deactivate: p.has('member.deactivate'),
			reactivate: p.has('member.reactivate'),
			resend: p.has('member.resend_invite'),
			reset2fa: p.has('member.reset_2fa'),
			anonymize: p.has('member.anonymize'),
			delete: p.has('member.delete'),
			grantException: p.has('member.grant_exception'),
			viewContact: p.has('member.view_private_contact')
		}
	};
};

type Ev = RequestEvent<{ id: string }>;
const actor = (event: Ev, auth: AuthContext) => ({ memberId: auth.memberId, ip: ipOf(event) });

/** Runs a service call, turns expected business-rule errors into a form message, then redirects with a notice. */
async function run(fn: () => Promise<unknown>, id: string, notice: string | (() => string)) {
	try {
		await fn();
	} catch (e) {
		if (e instanceof DomainError) return fail(400, { message: e.message });
		throw e;
	}
	redirect(303, `/admin/members/${id}?notice=${typeof notice === 'function' ? notice() : notice}`);
}

const nameSchema = z.object({
	firstName: z.string().trim().min(1).max(80),
	lastName: z.string().trim().min(1).max(80)
});

export const actions = {
	updateName: guard('member.edit', async (event: Ev, auth) => {
		const p = nameSchema.safeParse(Object.fromEntries(await event.request.formData()));
		if (!p.success) return fail(400, { message: 'Enter a first and last name.' });
		return run(
			() =>
				svc.updateName(
					getDb(),
					actor(event, auth),
					event.params.id,
					p.data.firstName,
					p.data.lastName
				),
			event.params.id,
			'saved'
		);
	}),

	setJoinedOn: guard('member.edit', async (event: Ev, auth) => {
		const f = await event.request.formData();
		return run(
			() =>
				svc.setJoinedOn(getDb(), actor(event, auth), event.params.id, formString(f, 'joinedOn')),
			event.params.id,
			'join-date-saved'
		);
	}),

	removePhoto: guard('member.edit', async (event: Ev, auth) =>
		run(
			() =>
				removePhotoByAdmin(getDb(), { memberId: auth.memberId, ip: ipOf(event) }, event.params.id),
			event.params.id,
			'photo-removed'
		)
	),

	setClassification: guard('member.assign_classification', async (event: Ev, auth) => {
		const f = await event.request.formData();
		return run(
			() =>
				svc.setClassification(
					getDb(),
					actor(event, auth),
					event.params.id,
					formString(f, 'classification')
				),
			event.params.id,
			'saved'
		);
	}),

	setRoles: guard('member.assign_role', async (event: Ev, auth) => {
		const f = await event.request.formData();
		const keys = f.getAll('roles').map(String);
		return run(
			() => svc.setRoles(getDb(), actor(event, auth), auth.permissions, event.params.id, keys),
			event.params.id,
			'saved'
		);
	}),

	resendInvite: guard('member.resend_invite', async (event: Ev, auth) => {
		let sent = false;
		return run(
			async () => {
				sent = await svc.resendInvitation(getDb(), actor(event, auth), event.params.id);
			},
			event.params.id,
			() => (sent ? 'invite-sent' : 'invite-failed')
		);
	}),

	deactivate: guard('member.deactivate', async (event: Ev, auth) =>
		run(
			() => svc.deactivate(getDb(), actor(event, auth), event.params.id),
			event.params.id,
			'deactivated'
		)
	),

	reactivate: guard('member.reactivate', async (event: Ev, auth) =>
		run(
			() => svc.reactivate(getDb(), actor(event, auth), event.params.id),
			event.params.id,
			'reactivated'
		)
	),

	reset2fa: guard('member.reset_2fa', async (event: Ev, auth) =>
		run(
			() => svc.reset2fa(getDb(), actor(event, auth), event.params.id),
			event.params.id,
			'2fa-reset'
		)
	),

	anonymize: guard('member.anonymize', async (event: Ev, auth) =>
		run(
			() => svc.setAnonymized(getDb(), actor(event, auth), event.params.id, true),
			event.params.id,
			'anonymized'
		)
	),

	removeAnonymity: guard('member.anonymize', async (event: Ev, auth) =>
		run(
			() => svc.setAnonymized(getDb(), actor(event, auth), event.params.id, false),
			event.params.id,
			'anonymity-removed'
		)
	),

	grantException: guard('member.grant_exception', async (event: Ev, auth) => {
		const f = await event.request.formData();
		return run(
			() =>
				access.grantException(
					getDb(),
					{
						memberId: auth.memberId,
						ip: ipOf(event),
						permissions: auth.permissions,
						sections: auth.sections
					},
					event.params.id,
					formString(f, 'section'),
					formString(f, 'reason')
				),
			event.params.id,
			'exception-granted'
		);
	}),

	removeException: guard('member.grant_exception', async (event: Ev, auth) => {
		const f = await event.request.formData();
		return run(
			() =>
				access.removeException(
					getDb(),
					{
						memberId: auth.memberId,
						ip: ipOf(event),
						permissions: auth.permissions,
						sections: auth.sections
					},
					event.params.id,
					formString(f, 'section')
				),
			event.params.id,
			'exception-removed'
		);
	}),

	delete: guard('member.delete', async (event: Ev, auth) => {
		try {
			await svc.deleteMember(getDb(), actor(event, auth), event.params.id);
		} catch (e) {
			if (e instanceof DomainError) return fail(400, { message: e.message });
			throw e;
		}
		redirect(303, '/admin/members');
	})
} satisfies Actions;
