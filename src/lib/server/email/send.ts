import { getConfig } from '../config.js';
import type { Message } from './templates.js';

/**
 * Sends through Resend's HTTP API (no package needed). In development with no RESEND_API_KEY the message
 * is printed to the terminal instead, so you can click the links without sending real email.
 * Throws if the provider refuses; callers decide whether that is fatal.
 */
export async function sendEmail(to: string, message: Message): Promise<void> {
	const config = getConfig();
	if (!config.RESEND_API_KEY || !config.MAIL_FROM) {
		if (config.APP_ENV === 'production')
			throw new Error('RESEND_API_KEY and MAIL_FROM must be set in production.');
		console.log(`\n[email to ${to}] ${message.subject}\n${message.text}\n`);
		return;
	}
	const res = await fetch('https://api.resend.com/emails', {
		method: 'POST',
		headers: {
			Authorization: `Bearer ${config.RESEND_API_KEY}`,
			'Content-Type': 'application/json'
		},
		body: JSON.stringify({
			from: config.MAIL_FROM,
			to: [to],
			subject: message.subject,
			text: message.text,
			html: message.html
		})
	});
	if (!res.ok) throw new Error(`Email provider answered ${res.status}`); // never include the response body or key
}

/** For notices where a failed email must not break the action that triggered it. */
export async function sendEmailQuietly(to: string, message: Message): Promise<boolean> {
	try {
		await sendEmail(to, message);
		return true;
	} catch (e) {
		console.error('email failed:', (e as Error).message);
		return false;
	}
}
