<script lang="ts">
	import { resolve } from '$app/paths';
	import { invalidateAll } from '$app/navigation';
	import { makeLogoPng } from '#lib/sponsors/logo-resize.js';
	import { LOGO_MAX_PIXELS } from '#lib/sponsors/limits.js';

	let { sponsorId, enabled, hasLogo }: { sponsorId: string; enabled: boolean; hasLogo: boolean } =
		$props();

	let busy = $state(false);
	let status = $state('');
	let problem = $state('');

	type Ticket = { message?: string; ticketId?: string; uploadUrl?: string; contentType?: string };

	async function send(file: File): Promise<void> {
		let png: Blob;
		try {
			png = await makeLogoPng(file);
		} catch {
			throw new Error('could not be read as a picture (choose PNG, JPEG or WebP)');
		}
		const t = await fetch(resolve('/admin/sponsors/[id]/logo/ticket', { id: sponsorId }), {
			method: 'POST'
		});
		const ticket = (await t.json()) as Ticket;
		if (!t.ok || !ticket.ticketId || !ticket.uploadUrl)
			throw new Error(ticket.message ?? 'the upload could not be started');
		const up = await fetch(ticket.uploadUrl, {
			method: 'PUT',
			headers: { 'Content-Type': ticket.contentType ?? 'image/png' },
			body: png
		});
		if (!up.ok) throw new Error('the upload did not finish');
		const c = await fetch(resolve('/admin/sponsors/[id]/logo/confirm', { id: sponsorId }), {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ ticketId: ticket.ticketId })
		});
		const done = (await c.json()) as { message?: string };
		if (!c.ok) throw new Error(done.message ?? 'the picture was not accepted');
	}

	async function choose(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		busy = true;
		problem = '';
		status = 'Uploading the logo…';
		try {
			await send(file);
			status = 'Logo saved.';
			await invalidateAll();
		} catch (e) {
			status = '';
			problem = `${file.name}: ${e instanceof Error ? e.message : 'something went wrong'}.`;
		}
		busy = false;
		input.value = '';
	}
</script>

{#if !enabled}
	<p class="hint">File upload is not set up yet.</p>
{:else}
	<div class="field">
		<label for="logo-file">{hasLogo ? 'Replace the logo' : 'Add a logo'}</label>
		<input
			id="logo-file"
			type="file"
			accept="image/png,image/jpeg,image/webp"
			onchange={choose}
			disabled={busy}
		/>
		<p class="hint">
			A PNG with a transparent background looks best. The picture is shrunk on your device to at
			most {LOGO_MAX_PIXELS} pixels and 500 KB.
		</p>
	</div>
	<p role="status" aria-live="polite" class="hint">{status}</p>
	{#if problem}<p class="error" role="alert">{problem}</p>{/if}
{/if}
