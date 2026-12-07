// Creates the very first System Administrator. Refuses to run if one already exists.
//   npm run admin:bootstrap -- --email you@example.org --first Ann --last Example
// Prints a one-time link (valid 72 hours). Open it, choose a password, then set up two-factor when asked.
import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { Pool, neonConfig } from '@neondatabase/serverless';
import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from 'ws';
import { buildAuth } from '../src/lib/server/auth/auth-factory.js';
import { seedAuthz } from '../src/lib/server/authz/seed.js';
import { auditLog } from '../src/lib/server/db/schema.js';
import { user as userTable } from '../src/lib/server/db/auth-schema.js';
import {
	accountInvitation,
	classification,
	member,
	memberRole,
	role
} from '../src/lib/server/db/identity-schema.js';
import { hashToken, INVITATION_LIFETIME_MS, newToken } from '../src/lib/server/members/tokens.js';

neonConfig.webSocketConstructor = ws;

function arg(name: string): string {
	const i = process.argv.indexOf(`--${name}`);
	const v = i >= 0 ? process.argv[i + 1] : undefined;
	if (!v || v.startsWith('--')) {
		console.error(
			`Missing --${name}. Usage: npm run admin:bootstrap -- --email you@example.org --first Ann --last Example`
		);
		process.exit(1);
	}
	return v;
}
const email = arg('email').trim().toLowerCase();
const first = arg('first').trim();
const last = arg('last').trim();

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
const origin = process.env.APP_ORIGIN;
const secret = process.env.BETTER_AUTH_SECRET;
if (!url || !origin || !secret || secret.length < 32) {
	console.error(
		'Set DATABASE_URL, APP_ORIGIN and BETTER_AUTH_SECRET (32+ characters) in .env first.'
	);
	process.exit(1);
}

const pool = new Pool({ connectionString: url });
const db = drizzle(pool);
try {
	await seedAuthz(db);

	const existing = await db
		.select({ id: memberRole.memberId })
		.from(memberRole)
		.innerJoin(role, eq(memberRole.roleId, role.id))
		.where(eq(role.key, 'system_administrator'))
		.limit(1);
	if (existing.length > 0) {
		console.error(
			'A System Administrator already exists. Create further accounts from Admin > Members.'
		);
		process.exit(1);
	}
	const taken = await db
		.select({ id: userTable.id })
		.from(userTable)
		.where(eq(userTable.email, email))
		.limit(1);
	if (taken.length > 0) {
		console.error('That email address is already in use.');
		process.exit(1);
	}

	const auth = buildAuth({ db, baseURL: origin, secret, sendResetPassword: async () => {} });
	const created = await auth.api.createUser({
		body: {
			email,
			password: randomBytes(32).toString('base64url'),
			name: `${first} ${last}`,
			role: 'user'
		}
	});

	const token = newToken();
	await db.transaction(async (tx) => {
		const [cls] = await tx
			.select()
			.from(classification)
			.where(eq(classification.key, 'board_member'))
			.limit(1);
		const [adminRole] = await tx
			.select()
			.from(role)
			.where(and(eq(role.key, 'system_administrator')))
			.limit(1);
		const [m] = await tx
			.insert(member)
			.values({
				userId: created.user.id,
				firstName: first,
				lastName: last,
				classificationId: cls.id,
				status: 'invited'
			})
			.returning({ id: member.id });
		await tx.insert(memberRole).values({ memberId: m.id, roleId: adminRole.id });
		await tx.insert(accountInvitation).values({
			memberId: m.id,
			tokenHash: hashToken(token),
			expiresAt: new Date(Date.now() + INVITATION_LIFETIME_MS)
		});
		await tx.insert(auditLog).values({
			action: 'member.bootstrap_admin_created',
			targetType: 'member',
			targetId: m.id,
			detail: { email }
		});
	});

	console.log('\nFirst System Administrator created.');
	console.log('Open this link within 72 hours to choose a password:\n');
	console.log(`  ${origin}/welcome/${encodeURIComponent(token)}\n`);
} finally {
	await pool.end();
}
