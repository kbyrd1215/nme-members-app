// Runs SP-1..SP-3 against a running dev server: node scripts/spike.mjs [baseUrl]
// Needs: dev server running (npm run dev), APP_ENV=development, Better Auth tables migrated.
import { totp } from './totp.mjs';

const BASE = process.argv[2] ?? 'http://localhost:5173';
const email = `spike+${Date.now()}@example.com`;
const password = 'correct horse battery staple 1';
const results = [];
const check = (name, pass, note = '') => {
	results.push({ name, pass });
	console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${note ? '  - ' + note : ''}`);
};

const randomIp = () => `198.51.100.${Math.floor(Math.random() * 250) + 1}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class Jar {
	cookies = new Map();
	ip = randomIp(); // each simulated client gets its own address so our own rate limit does not interfere
	async req(path, { method = 'POST', body, headers = {} } = {}) {
		const cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
		const res = await fetch(BASE + path, {
			method,
			redirect: 'manual',
			headers: {
				'content-type': 'application/json',
				origin: BASE,
				'x-forwarded-for': this.ip,
				...(cookie ? { cookie } : {}),
				...headers
			},
			body: body ? JSON.stringify(body) : undefined
		});
		for (const c of res.headers.getSetCookie?.() ?? []) {
			const [pair] = c.split(';');
			const i = pair.indexOf('=');
			const k = pair.slice(0, i),
				v = pair.slice(i + 1);
			if (v === '' || /max-age=0/i.test(c)) this.cookies.delete(k);
			else this.cookies.set(k, v);
		}
		let data = null;
		try {
			data = await res.json();
		} catch {}
		return { status: res.status, data };
	}
}
const spike = (action, body) => new Jar().req(`/dev/spike?action=${action}`, { body });

// ---------- SP-1 ----------
const created = await spike('create', { email });
check(
	'SP-1a createUser with random unknown password works without a session',
	created.data?.ok === true,
	JSON.stringify(created.data)
);
const userId = created.data?.userId;

const setpw = await spike('set-password-ctx', { userId, password });
check(
	'SP-1b set first password with the internal adapter (no session)',
	setpw.data?.ok === true,
	JSON.stringify(setpw.data).slice(0, 200)
);

const a = new Jar();
const signin = await a.req('/api/auth/sign-in/email', { body: { email, password } });
check(
	'SP-1c sign in with the newly set password',
	signin.status === 200 && !!signin.data?.user,
	`status ${signin.status}`
);

const reset = await spike('request-reset', { email });
const soon = (reset.data?.verification ?? []).map(
	(v) => (new Date(v.expiresAt) - new Date(v.createdAt)) / 1000
);
check(
	'SP-1d reset token lifetime is about 3600 s',
	soon.some((s) => s > 3500 && s < 3700),
	`lifetimes seen (s): ${soon.join(', ')}`
);

// ---------- SP-2 ----------
const enable = await a.req('/api/auth/two-factor/enable', { body: { password } });
const uri = enable.data?.totpURI ?? '';
const secret = new URL(uri || 'otpauth://totp/x?secret=').searchParams.get('secret');
check(
	'SP-2a enable 2FA returns totpURI and 10 backup codes',
	!!secret && enable.data?.backupCodes?.length === 10,
	`status ${enable.status}`
);
const backup = enable.data?.backupCodes ?? [];

const verified = await a.req('/api/auth/two-factor/verify-totp', { body: { code: totp(secret) } });
check(
	'SP-2b verify-totp with our own TOTP implementation activates 2FA',
	verified.status === 200,
	`status ${verified.status} ${JSON.stringify(verified.data).slice(0, 150)}`
);

const b = new Jar();
const s2 = await b.req('/api/auth/sign-in/email', { body: { email, password } });
check(
	'SP-2c sign-in now answers twoFactorRedirect (no full session yet)',
	s2.data?.twoFactorRedirect === true,
	JSON.stringify(s2.data).slice(0, 150)
);
const me1 = await b.req('/api/auth/get-session', { method: 'GET' });
check(
	'SP-2c2 no usable session before the code is entered',
	!me1.data?.session,
	JSON.stringify(me1.data)?.slice(0, 120)
);

const code2 = await b.req('/api/auth/two-factor/verify-totp', {
	body: { code: totp(secret), trustDevice: false }
});
const me2 = await b.req('/api/auth/get-session', { method: 'GET' });
check(
	'SP-2c3 correct code gives a session',
	code2.status === 200 && !!me2.data?.session,
	`status ${code2.status}`
);

const c = new Jar();
await c.req('/api/auth/sign-in/email', { body: { email, password } });
const bc = await c.req('/api/auth/two-factor/verify-backup-code', { body: { code: backup[0] } });
check('SP-2e backup code signs in', bc.status === 200, `status ${bc.status}`);
const d = new Jar();
await d.req('/api/auth/sign-in/email', { body: { email, password } });
const bc2 = await d.req('/api/auth/two-factor/verify-backup-code', { body: { code: backup[0] } });
check('SP-2e2 the same backup code cannot be reused', bc2.status !== 200, `status ${bc2.status}`);

// built-in 2FA lockout: space attempts 11 s apart so Better Auth's short rate limit on 2FA
// endpoints does not hide the account lockout. Takes about 1.5 minutes.
const e = new Jar();
await e.req('/api/auth/sign-in/email', { body: { email, password } });
let lockedAt = null;
for (let i = 1; i <= 8; i++) {
	const r = await e.req('/api/auth/two-factor/verify-totp', { body: { code: '000000' } });
	console.log(
		`INFO  wrong 2FA code #${i}: status ${r.status} ${JSON.stringify(r.data).slice(0, 120)}`
	);
	if (/lock|too many/i.test(JSON.stringify(r.data)) && lockedAt === null) lockedAt = i;
	await sleep(11000);
}
console.log(
	`INFO  2FA account lockout first reported at wrong attempt: ${lockedAt ?? 'never within 8'}`
);
const okAfter = await e.req('/api/auth/two-factor/verify-totp', { body: { code: totp(secret) } });
console.log(
	`INFO  correct code after those failures: status ${okAfter.status} ${JSON.stringify(okAfter.data).slice(0, 120)}`
);

const rst = await spike('reset-2fa', { userId });
const f = new Jar();
const s3 = await f.req('/api/auth/sign-in/email', { body: { email, password } });
check(
	'SP-2d after our admin 2FA reset, sign-in no longer asks for a code',
	rst.data?.ok === true &&
		s3.status === 200 &&
		!!s3.data?.user &&
		s3.data?.twoFactorRedirect !== true,
	JSON.stringify(s3.data).slice(0, 120)
);

// ---------- SP-1e / ban ----------
const g = new Jar();
await g.req('/api/auth/sign-in/email', { body: { email, password } });
const before = await spike('sessions', { userId });
const banRes = await spike('ban', { userId });
console.log('INFO  ban response:', JSON.stringify(banRes.data));
const after = await spike('sessions', { userId });
const gs = await g.req('/api/auth/get-session', { method: 'GET' });
const banned = await new Jar().req('/api/auth/sign-in/email', { body: { email, password } });
console.log('INFO  sign-in after ban:', banned.status, JSON.stringify(banned.data));
check(
	'SP-1e banUser removes sessions and blocks sign-in',
	banRes.data?.ok === true && after.data?.count === 0 && !gs.data?.session && banned.status === 403,
	`sessions ${before.data?.count} -> ${after.data?.count}, sign-in status ${banned.status}`
);
await spike('unban', { userId });

// ---------- SP-3 ----------
await sleep(61000); // let any window expire
const wrongEmail = `nobody+${Date.now()}@example.com`;
const fixed = new Jar();
const codes = [];
for (let i = 0; i < 8; i++)
	codes.push(
		(
			await fixed.req('/api/auth/sign-in/email', {
				body: { email: wrongEmail, password: 'x'.repeat(14) }
			})
		).status
	);
check(
	'SP-3a from ONE address: 5 tries pass through, then 429',
	codes.slice(0, 5).every((c) => c !== 429) && codes.slice(5).every((c) => c === 429),
	`statuses: ${codes.join(' ')}`
);
const spoofed = [];
for (let i = 0; i < 8; i++)
	spoofed.push(
		(
			await new Jar().req('/api/auth/sign-in/email', {
				body: { email: wrongEmail, password: 'x'.repeat(14) }
			})
		).status
	);
console.log(
	`INFO  SP-3b a different X-Forwarded-For each time: ${spoofed.join(' ')}  (no 429 = the limit can be dodged by spoofing the header)`
);

console.log(`\n${results.filter((r) => r.pass).length}/${results.length} checks passed`);
