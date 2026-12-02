import * as env from '$app/env/private';
import { parseConfig, type AppConfig } from './config-schema';

let cached: AppConfig | undefined;

/** The only place the application reads environment variables. Throws if the configuration is invalid. */
export function getConfig(): AppConfig {
	return (cached ??= parseConfig({ ...env }));
}
