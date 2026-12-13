// Thin wrapper over Cloudflare R2's S3-compatible API using aws4fetch (signing only; no SDK).
// The bucket is private: there is no public address. Browsers get short-lived signed addresses.
import { AwsClient } from 'aws4fetch';
import { getConfig } from '../config.js';

export function storageConfigured(): boolean {
	const c = getConfig();
	return !!(c.R2_ACCOUNT_ID && c.R2_ACCESS_KEY_ID && c.R2_SECRET_ACCESS_KEY && c.R2_BUCKET_FILES);
}

function setup() {
	const c = getConfig();
	if (!c.R2_ACCOUNT_ID || !c.R2_ACCESS_KEY_ID || !c.R2_SECRET_ACCESS_KEY || !c.R2_BUCKET_FILES) {
		throw new Error('File storage is not configured (R2_* variables).');
	}
	// service "s3" and region "auto" are required by the signing library; R2 ignores them.
	const aws = new AwsClient({
		accessKeyId: c.R2_ACCESS_KEY_ID,
		secretAccessKey: c.R2_SECRET_ACCESS_KEY,
		service: 's3',
		region: 'auto'
	});
	const base = `https://${c.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${c.R2_BUCKET_FILES}`;
	return { aws, base, bucket: c.R2_BUCKET_FILES };
}

const encodeKey = (key: string) => key.split('/').map(encodeURIComponent).join('/');

/** Signed address the browser may PUT one file to. The content type is part of the signature, so the browser must send the same one. */
export async function presignPut(
	key: string,
	contentType: string,
	expiresSeconds: number
): Promise<string> {
	const { aws, base } = setup();
	const url = new URL(`${base}/${encodeKey(key)}`);
	url.searchParams.set('X-Amz-Expires', String(expiresSeconds));
	// allHeaders: aws4fetch leaves Content-Type out of the signature by default; this locks the upload to that type.
	const signed = await aws.sign(
		new Request(url, { method: 'PUT', headers: { 'Content-Type': contentType } }),
		{ aws: { signQuery: true, allHeaders: true } }
	);
	return signed.url;
}

/** `overrides` set the response headers of the download (SP-6 confirmed R2 honours these): file name and content type. */
export async function presignGet(
	key: string,
	expiresSeconds: number,
	overrides: { contentDisposition?: string; contentType?: string } = {}
): Promise<string> {
	const { aws, base } = setup();
	const url = new URL(`${base}/${encodeKey(key)}`);
	url.searchParams.set('X-Amz-Expires', String(expiresSeconds));
	if (overrides.contentDisposition)
		url.searchParams.set('response-content-disposition', overrides.contentDisposition);
	if (overrides.contentType) url.searchParams.set('response-content-type', overrides.contentType);
	const signed = await aws.sign(new Request(url, { method: 'GET' }), { aws: { signQuery: true } });
	return signed.url;
}

/** Size of an object, or null if it does not exist. */
export async function headObject(key: string): Promise<{ size: number } | null> {
	const { aws, base } = setup();
	const res = await aws.fetch(`${base}/${encodeKey(key)}`, { method: 'HEAD' });
	if (res.status === 404) return null;
	if (!res.ok) throw new Error(`Storage HEAD failed (${res.status})`);
	return { size: Number(res.headers.get('content-length') ?? '0') };
}

/** The first n bytes of an object, or null if it does not exist. */
export async function readStart(key: string, n: number): Promise<Uint8Array | null> {
	const { aws, base } = setup();
	const res = await aws.fetch(`${base}/${encodeKey(key)}`, {
		headers: { Range: `bytes=0-${n - 1}` }
	});
	if (res.status === 404) return null;
	if (!res.ok) throw new Error(`Storage read failed (${res.status})`);
	return new Uint8Array(await res.arrayBuffer());
}

export async function copyObject(from: string, to: string): Promise<void> {
	const { aws, base, bucket } = setup();
	const res = await aws.fetch(`${base}/${encodeKey(to)}`, {
		method: 'PUT',
		headers: { 'x-amz-copy-source': `/${bucket}/${encodeKey(from)}` }
	});
	if (!res.ok) throw new Error(`Storage copy failed (${res.status})`);
}

export async function deleteObject(key: string): Promise<void> {
	const { aws, base } = setup();
	const res = await aws.fetch(`${base}/${encodeKey(key)}`, { method: 'DELETE' });
	if (!res.ok && res.status !== 404) throw new Error(`Storage delete failed (${res.status})`);
}
