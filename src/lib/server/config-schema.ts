import { z } from 'zod';

// Pure validation, with no SvelteKit imports, so it can be unit tested.
export const configSchema = z
	.object({
		APP_ENV: z.enum(['development', 'production']).default('development'),
		APP_ORIGIN: z.string().url(),
		DATABASE_URL: z.string().startsWith('postgres'),
		DATABASE_URL_UNPOOLED: z.string().startsWith('postgres').optional(),

		// Phase 1 onward
		BETTER_AUTH_SECRET: z.string().min(32).optional(),
		RESEND_API_KEY: z.string().optional(),
		MAIL_FROM: z.string().optional(),

		// Phase 6 onward
		R2_ACCOUNT_ID: z.string().optional(),
		R2_ACCESS_KEY_ID: z.string().optional(),
		R2_SECRET_ACCESS_KEY: z.string().optional(),
		R2_BUCKET_FILES: z.string().optional()
	})
	.refine((c) => c.APP_ENV !== 'production' || c.APP_ORIGIN.startsWith('https://'), {
		message: 'APP_ORIGIN must use https:// in production',
		path: ['APP_ORIGIN']
	});

export type AppConfig = z.infer<typeof configSchema>;

export function parseConfig(env: Record<string, string | undefined>): AppConfig {
	// Hosting dashboards sometimes pass empty strings for unset variables.
	const cleaned = Object.fromEntries(
		Object.entries(env).filter(([, v]) => v !== undefined && v !== '')
	);
	const result = configSchema.safeParse(cleaned);
	if (!result.success) {
		const problems = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
		throw new Error(`Invalid configuration: ${problems}`);
	}
	return result.data;
}
