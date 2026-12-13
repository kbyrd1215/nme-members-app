// Browser side of a document upload: ticket, direct upload to storage, confirm. Browser-safe (no server imports).
export type UploadFields = {
	title: string;
	documentDate: string;
	description: string;
	restricted: boolean;
	classificationIds: string[];
};

async function postJson(url: string, body: unknown): Promise<Record<string, unknown>> {
	const res = await fetch(url, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(body)
	});
	let data: Record<string, unknown> = {};
	try {
		data = (await res.json()) as Record<string, unknown>;
	} catch {
		/* not JSON */
	}
	if (!res.ok)
		throw new Error(typeof data.message === 'string' ? data.message : 'The request was refused.');
	return data;
}

/** Sends one file. For a new document pass `fields`; for a new version of an existing one pass `documentId`. */
export async function sendDocument(
	file: File,
	opts: { kind: string; documentId?: string | null; fields?: UploadFields }
): Promise<string> {
	const ticket = await postJson('/admin/documents/upload/ticket', {
		kind: opts.kind,
		fileName: file.name,
		size: file.size,
		documentId: opts.documentId ?? null
	});
	const uploadUrl = String(ticket.uploadUrl);
	const contentType = String(ticket.contentType);
	let put: Response;
	try {
		put = await fetch(uploadUrl, {
			method: 'PUT',
			headers: { 'Content-Type': contentType },
			body: file
		});
	} catch {
		throw new Error('The file could not be sent to storage. Check your connection and try again.');
	}
	if (!put.ok) throw new Error('Storage did not accept the file. Please try again.');
	const done = await postJson('/admin/documents/upload/confirm', {
		ticketId: ticket.ticketId,
		...(opts.fields ?? {})
	});
	return String(done.documentId);
}
