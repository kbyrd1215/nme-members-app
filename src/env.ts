import { defineEnvVars } from '@sveltejs/kit/env';

// Declares which environment variables the app reads. They are all private (server-only) and read at runtime.
// Validation lives in src/lib/server/config-schema.ts, so here each value is passed through as-is
// (returning undefined from the schema function makes the variable optional at this layer).
const raw = (value: string | undefined) => value;

export const variables = defineEnvVars({
	APP_ENV: { schema: raw, description: "'development' or 'production'" },
	APP_ORIGIN: {
		schema: raw,
		description: 'Public origin of the app, e.g. https://members.example.org'
	},
	DATABASE_URL: { schema: raw, description: 'Pooled Postgres connection string' },
	DATABASE_URL_UNPOOLED: {
		schema: raw,
		description: 'Direct Postgres connection string (migrations)'
	},
	BETTER_AUTH_SECRET: { schema: raw },
	RESEND_API_KEY: { schema: raw },
	MAIL_FROM: { schema: raw },
	R2_ACCOUNT_ID: { schema: raw },
	R2_ACCESS_KEY_ID: { schema: raw },
	R2_SECRET_ACCESS_KEY: { schema: raw },
	R2_BUCKET_FILES: { schema: raw }
});
