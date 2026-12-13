// SP-6: checks how Cloudflare R2 treats signed download addresses, so Phase 6 can name downloaded files properly.
// Run once:  npm run spike:r2        (needs the same R2_* values as the app, in your .env)
// It uploads one tiny test file under "spike/", runs five checks, deletes the file, and prints PASS or FAIL for each.
// Nothing else in the bucket is read or changed. Copy the whole output back to me.
import 'dotenv/config';
import { AwsClient } from 'aws4fetch';

const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_FILES } = process.env;
if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET_FILES) {
	console.error('The R2_* values are not all set in .env.');
	process.exit(1);
}
const aws = new AwsClient({
	accessKeyId: R2_ACCESS_KEY_ID,
	secretAccessKey: R2_SECRET_ACCESS_KEY,
	service: 's3',
	region: 'auto'
});
const base = `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${R2_BUCKET_FILES}`;
const id = crypto.randomUUID();
const keyA = `spike/${id}-a`;
const keyB = `spike/${id}-b`;
const body = '%PDF-1.4\n% SP-6 spike file, safe to delete\n';

type Row = { name: string; ok: boolean; detail: string };
const rows: Row[] = [];
const record = (name: string, ok: boolean, detail: string) => {
	rows.push({ name, ok, detail });
	console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${detail}`);
};

async function signedGet(key: string, overrides: Record<string, string> = {}): Promise<string> {
	const url = new URL(`${base}/${key}`);
	url.searchParams.set('X-Amz-Expires', '60');
	for (const [k, v] of Object.entries(overrides)) url.searchParams.set(k, v);
	return (await aws.sign(new Request(url, { method: 'GET' }), { aws: { signQuery: true } })).url;
}

async function check(
	name: string,
	key: string,
	overrides: Record<string, string>,
	expect: { disposition?: RegExp; type?: RegExp }
) {
	try {
		const res = await fetch(await signedGet(key, overrides));
		const cd = res.headers.get('content-disposition') ?? '(none)';
		const ct = res.headers.get('content-type') ?? '(none)';
		await res.arrayBuffer();
		const ok =
			res.ok &&
			(!expect.disposition || expect.disposition.test(cd)) &&
			(!expect.type || expect.type.test(ct));
		record(name, ok, `status ${res.status}; content-disposition: ${cd}; content-type: ${ct}`);
	} catch (e) {
		record(name, false, `error: ${(e as Error).message}`);
	}
}

try {
	// Setup: one object stored the way the app would store a PDF.
	const put = await aws.fetch(`${base}/${keyA}`, {
		method: 'PUT',
		headers: { 'Content-Type': 'application/pdf' },
		body
	});
	if (!put.ok)
		throw new Error(`Could not upload the test file (${put.status}). Check the R2_* values.`);

	await check('1 plain signed GET (no overrides)', keyA, {}, { type: /pdf/ });
	await check(
		'2 response-content-disposition with a simple file name',
		keyA,
		{ 'response-content-disposition': 'attachment; filename="Board-minutes-2026-03.pdf"' },
		{ disposition: /attachment;\s*filename="Board-minutes-2026-03\.pdf"/ }
	);
	await check(
		'3 response-content-disposition with spaces, a quote and an accent (RFC 5987)',
		keyA,
		{
			'response-content-disposition': `attachment; filename="Board minutes March 2026.pdf"; filename*=UTF-8''${encodeURIComponent('Board minutes – Café.pdf')}`
		},
		{ disposition: /attachment/ }
	);
	await check(
		'4 response-content-type forces a fixed type',
		keyA,
		{ 'response-content-type': 'application/octet-stream' },
		{ type: /octet-stream/ }
	);
	await check(
		'5 inline PDF with a forced type',
		keyA,
		{ 'response-content-disposition': 'inline', 'response-content-type': 'application/pdf' },
		{ disposition: /inline/, type: /application\/pdf/ }
	);

	// Fallback: store the disposition and type with the object when copying it into place.
	const copy = await aws.fetch(`${base}/${keyB}`, {
		method: 'PUT',
		headers: {
			'x-amz-copy-source': `/${R2_BUCKET_FILES}/${keyA}`,
			'x-amz-metadata-directive': 'REPLACE',
			'Content-Type': 'application/pdf',
			'Content-Disposition': 'attachment; filename="Stored-with-object.pdf"'
		}
	});
	if (!copy.ok)
		record('6 fallback: copy with replaced metadata', false, `copy failed (${copy.status})`);
	else
		await check(
			'6 fallback: copy with replaced metadata, then plain signed GET',
			keyB,
			{},
			{ disposition: /Stored-with-object\.pdf/, type: /pdf/ }
		);
} catch (e) {
	console.error((e as Error).message);
} finally {
	for (const k of [keyA, keyB])
		await aws.fetch(`${base}/${k}`, { method: 'DELETE' }).catch(() => undefined);
	console.log('\nTest files deleted.');
	const bad = rows.filter((r) => !r.ok).map((r) => r.name.split(' ')[0]);
	console.log(bad.length === 0 ? 'All checks passed.' : `Checks that failed: ${bad.join(', ')}.`);
}
