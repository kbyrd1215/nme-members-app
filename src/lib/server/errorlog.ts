import { getDb } from './db/client';
import { errorLog } from './db/schema';

export type ErrorEntry = {
	requestId: string;
	route?: string | null;
	memberId?: string | null;
	error: unknown;
};

/** Writes an unexpected error to error_log. It never throws; if the database is down it logs to the console. */
export async function logError(entry: ErrorEntry): Promise<void> {
	const err = entry.error instanceof Error ? entry.error : new Error(String(entry.error));
	try {
		await getDb()
			.insert(errorLog)
			.values({
				requestId: entry.requestId,
				route: entry.route ?? null,
				memberId: entry.memberId ?? null,
				message: err.message.slice(0, 2000),
				stack: err.stack?.slice(0, 8000) ?? null
			});
	} catch (writeFailure) {
		console.error('error_log write failed', writeFailure);
		console.error(`[${entry.requestId}]`, err);
	}
}
