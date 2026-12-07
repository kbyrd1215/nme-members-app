import { describe, expect, it } from 'vitest';
import { parseConfig } from './config-schema';

const valid = {
	APP_ENV: 'development',
	APP_ORIGIN: 'http://localhost:5173',
	DATABASE_URL: 'postgresql://user:pass@host/db'
};

describe('parseConfig', () => {
	it('accepts a minimal valid development configuration', () => {
		expect(parseConfig(valid).APP_ENV).toBe('development');
	});

	// it('fails when DATABASE_URL is missing', () => {
	// 	// const { DATABASE_URL: _omit, ...rest } = valid;
	// 	// expect(() => parseConfig(rest)).toThrow(/DATABASE_URL/);
	// 	const rest: Record<string, string> = { ...valid };
	// 	delete rest.DATABASE_URL;
	// });

	it('fails when DATABASE_URL is missing', () => {
		const rest: Record<string, string> = { ...valid };
		delete rest.DATABASE_URL;
		expect(() => parseConfig(rest)).toThrow(/DATABASE_URL/);
	});

	it('treats empty strings as unset', () => {
		expect(() => parseConfig({ ...valid, DATABASE_URL: '' })).toThrow(/DATABASE_URL/);
	});

	it('requires https in production', () => {
		expect(() => parseConfig({ ...valid, APP_ENV: 'production' })).toThrow(/https/);
		expect(
			parseConfig({
				...valid,
				APP_ENV: 'production',
				APP_ORIGIN: 'https://members.northmississippiendurance.org'
			}).APP_ENV
		).toBe('production');
	});

	it('rejects a too-short auth secret', () => {
		expect(() => parseConfig({ ...valid, BETTER_AUTH_SECRET: 'short' })).toThrow(
			/BETTER_AUTH_SECRET/
		);
	});
});
