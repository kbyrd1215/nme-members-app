// Structure tests for the operations files (Phase 10c, P10-11). They read the workflows and documents, so a later edit that
// weakens a backup rule, or adds a secret nobody documented, fails in CI.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const wf = join(root, '.github/workflows');
const read = (f: string) => readFileSync(f, 'utf8');
const workflows = existsSync(wf) ? readdirSync(wf).filter((f) => f.endsWith('.yml')) : [];
const runbook = read(join(root, 'docs/RUNBOOK.md'));

describe('workflows', () => {
	it('finds the workflows', () => {
		for (const f of ['backup.yml', 'backup-files.yml', 'backup-check.yml', 'maintenance.yml'])
			expect(workflows, f).toContain(f);
	});

	it('gives every workflow read-only repository permissions', () => {
		for (const f of workflows)
			expect(read(join(wf, f)), f).toMatch(/permissions:\s*\n\s+contents: read/);
	});

	it('documents every secret a workflow uses in the runbook', () => {
		const missing: string[] = [];
		for (const f of workflows) {
			for (const m of read(join(wf, f)).matchAll(/secrets\.([A-Z0-9_]+)/g))
				if (!runbook.includes(m[1])) missing.push(`${f}: ${m[1]}`);
		}
		expect(missing).toEqual([]);
	});

	it('never prints a secret', () => {
		for (const f of workflows) {
			const lines = read(join(wf, f))
				.split('\n')
				.filter(
					(l) =>
						/\becho\b/.test(l) &&
						/secrets\.|\$\{?(AWS_SECRET_ACCESS_KEY|DATABASE_URL_UNPOOLED)\b/.test(l)
				);
			expect(lines, f).toEqual([]);
		}
	});
});

describe('database backup', () => {
	const text = read(join(wf, 'backup.yml'));

	it('encrypts before uploading and rejects post-quantum or private keys', () => {
		expect(text).toContain('age1pq1*');
		expect(text.indexOf('age "${recipients[@]}"')).toBeGreaterThan(-1);
		expect(text.indexOf('age "${recipients[@]}"')).toBeLessThan(text.indexOf('aws s3 cp "$file"'));
	});

	it('supports a second and third key holder', () => {
		expect(text).toContain('AGE_PUBLIC_KEY_2');
		expect(text).toContain('AGE_PUBLIC_KEY_3');
	});

	it('can be made to fail on purpose to test the alert', () => {
		expect(text).toContain('test_failure');
		expect(text).toMatch(/if: \$\{\{ inputs\.test_failure \}\}/);
	});

	it('checks the dump can be read before keeping it', () => {
		expect(text).toContain('pg_restore');
		expect(text).toContain('TABLE DATA');
	});
});

describe('file backup', () => {
	const text = read(join(wf, 'backup-files.yml'));

	it('never deletes from the backup', () => {
		expect(text).not.toMatch(/--delete\b/);
		expect(text).not.toMatch(/\bs3 (rm|rb|mv)\b/);
	});

	it('uses a read-only key for the live bucket and the backup key only for the backup bucket', () => {
		expect(text).toContain('R2_FILES_READ_ACCESS_KEY_ID');
		expect(text).toContain('R2_FILES_READ_SECRET_ACCESS_KEY');
		const download = text.slice(
			text.indexOf('Download the live files'),
			text.indexOf('Add them to the backup bucket')
		);
		const upload = text.slice(text.indexOf('Add them to the backup bucket'));
		expect(download).not.toContain('R2_BACKUP_');
		expect(upload).not.toContain('R2_FILES_');
	});

	it('leaves unfinished uploads out and records a marker for the freshness check', () => {
		expect(text).toContain('--exclude "pending/*"');
		expect(text).toContain('status/files-last-run.txt');
	});
});

describe('freshness check', () => {
	const text = read(join(wf, 'backup-check.yml'));

	it('looks at both the database backup and the file-copy marker and fails when either is old', () => {
		expect(text).toContain('daily/');
		expect(text).toContain('status/files-last-run.txt');
		expect(text).toContain('MAX_AGE_HOURS');
		expect(text).toContain('exit "$fail"');
	});
});

describe('operations documents', () => {
	it('keeps the sections other documents point to', () => {
		for (const h of [
			'## 1. Who can get in',
			'## 3. Adding or changing backup key holders',
			'## 5. Restore the database',
			'## 6. Restore a file from the backup',
			'## 7. Roll back a bad deploy',
			'## 8. Lost authenticator',
			'## 11. Restore test log'
		]) {
			expect(runbook, h).toContain(h);
		}
	});

	it('has an administrator guide whose button names exist in the app', () => {
		const guide = read(join(root, 'docs/ADMIN_GUIDE.md'));
		const routes = join(root, 'src');
		const files: string[] = [];
		const walk = (d: string) => {
			for (const f of readdirSync(d, { withFileTypes: true })) {
				const p = join(d, f.name);
				if (f.isDirectory()) walk(p);
				else if (p.endsWith('.svelte')) files.push(read(p));
			}
		};
		walk(routes);
		const app = files.join('\n');
		const quoted = [...guide.matchAll(/\*\*([A-Z][^*]{2,40})\*\*/g)].map((m) => m[1]);
		// Buttons and links named in bold that must appear in the app's pages (or are known headings in this guide's own prose).
		const mustExist = [
			'Create and send invitation',
			'Resend invitation',
			'Save classification',
			'Save roles',
			'Reset two-factor',
			'Show as anonymous',
			'Grant access',
			'Save as draft',
			'Save and publish',
			'Check recipients',
			'Withdraw notification',
			'Upload and save draft',
			'Upload new version',
			'Hide this sponsor',
			'Move up',
			'Move down',
			'Switch off',
			'Add quote',
			'Create copy',
			'New member'
		];
		for (const name of mustExist) {
			expect(quoted, `${name} named in the guide`).toContain(name);
			expect(app, `${name} exists in the app`).toContain(name);
		}
	});

	it('lists every item the go-live checklist depends on', () => {
		const golive = read(join(root, 'docs/GOLIVE.md'));
		for (const t of [
			'second System Administrator',
			'second backup key holder',
			'restore has been tested',
			'uptime monitor',
			'Rollback has been practised'
		])
			expect(golive.toLowerCase(), t).toContain(t.toLowerCase());
	});
});
