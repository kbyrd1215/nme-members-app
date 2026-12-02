import { isIP } from 'node:net';
import { assertSafeDetail } from './audit-guard';
import { getDb, type Db } from './db/client';
import { auditLog } from './db/schema';

export type AuditEntry = {
	actorMemberId?: string | null;
	action: string;
	targetType?: string;
	targetId?: string;
	detail?: Record<string, unknown>;
	ipAddress?: string | null;
};

/**
 * Writes one audit row. Pass a transaction as "executor" so the audit row commits or rolls back
 * together with the change it describes.
 */
export async function writeAudit(
	entry: AuditEntry,
	executor: Pick<Db, 'insert'> = getDb()
): Promise<void> {
	const detail = entry.detail ?? {};
	assertSafeDetail(detail);
	await executor.insert(auditLog).values({
		actorMemberId: entry.actorMemberId ?? null,
		action: entry.action,
		targetType: entry.targetType ?? null,
		targetId: entry.targetId ?? null,
		detail,
		ipAddress: entry.ipAddress && isIP(entry.ipAddress) ? entry.ipAddress : null
	});
}
