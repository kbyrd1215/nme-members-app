// Plain, short messages. Each returns text and a minimal HTML version. Pure, so it is unit tested.
export type Message = { subject: string; text: string; html: string };

export function escapeHtml(s: string): string {
	return s
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

function wrap(
	subject: string,
	paragraphs: string[],
	link?: { url: string; label: string }
): Message {
	const text = [
		...paragraphs,
		...(link ? [`${link.label}: ${link.url}`] : []),
		'',
		'North Mississippi Endurance'
	].join('\n\n');
	const html =
		`<div style="font-family:system-ui,sans-serif;color:#1d2734;max-width:32rem">` +
		paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('') +
		(link
			? `<p><a href="${escapeHtml(link.url)}" style="background:#1b766e;color:#fff;padding:.6rem 1rem;border-radius:.4rem;text-decoration:none;display:inline-block">${escapeHtml(link.label)}</a></p>` +
				`<p style="font-size:.85rem">If the button does not work, copy this address into your browser:<br>${escapeHtml(link.url)}</p>`
			: '') +
		`<p>North Mississippi Endurance</p></div>`;
	return { subject, text, html };
}

export const invitationEmail = (firstName: string, url: string): Message =>
	wrap(
		'Set up your North Mississippi Endurance account',
		[
			`Hello ${firstName},`,
			'An account has been created for you on the North Mississippi Endurance members site. Use the link below to choose your password. The link works once and expires in 72 hours.'
		],
		{ url, label: 'Set my password' }
	);

export const passwordResetEmail = (url: string): Message =>
	wrap(
		'Reset your North Mississippi Endurance password',
		[
			'Someone asked to reset the password for this account. Use the link below within 1 hour. If this was not you, you can ignore this message; your password has not changed.'
		],
		{ url, label: 'Choose a new password' }
	);

export const reactivationEmail = (firstName: string, url: string): Message =>
	wrap(
		'Your North Mississippi Endurance account is active again',
		[
			`Hello ${firstName},`,
			'Your account has been reactivated. Use the link below within 1 hour to choose a new password and sign in.'
		],
		{ url, label: 'Choose a new password' }
	);

export type SecurityNotice =
	| 'lockout'
	| 'password_changed'
	| 'two_factor_on'
	| 'two_factor_off'
	| 'two_factor_reset'
	| 'activated';

const NOTICE_TEXT: Record<SecurityNotice, [string, string]> = {
	lockout: [
		'Sign-in locked for 15 minutes',
		'There were 5 failed sign-in attempts on your account, so sign-in is paused for 15 minutes. If this was you, wait and try again. If it was not, use "Forgot password" after the pause and tell a board member.'
	],
	password_changed: [
		'Your password was changed',
		'The password for your account was changed and other devices were signed out. If this was not you, reset your password now and tell a board member.'
	],
	two_factor_on: ['Two-factor sign-in turned on', 'Two-factor sign-in is now on for your account.'],
	two_factor_off: [
		'Two-factor sign-in turned off',
		'Two-factor sign-in was turned off for your account. If this was not you, reset your password now and tell a board member.'
	],
	two_factor_reset: [
		'Your two-factor setup was reset',
		'An administrator reset the two-factor setup on your account. You will be asked to set it up again the next time you sign in.'
	],
	activated: [
		'Your account is ready',
		'Your password was set and your account is active. If this was not you, tell a board member right away.'
	]
};

export function securityNoticeEmail(kind: SecurityNotice): Message {
	const [subject, body] = NOTICE_TEXT[kind];
	return wrap(subject, [body]);
}
