<script lang="ts">
	import { resolve } from '$app/paths';
	import { invalidateAll } from '$app/navigation';
	import { COVER_ALT_MAX } from '#lib/content/limits.js';
	import { makeRaceJpegs } from '#lib/races/photo-resize.js';

	let { articleId, enabled, hasCover }: { articleId: string; enabled: boolean; hasCover: boolean } =
		$props();

	let busy = $state(false);
	let status = $state('');
	let problem = $state('');
	let alt = $state('');

	type Ticket = {
		message?: string;
		ticketId?: string;
		viewUploadUrl?: string;
		thumbUploadUrl?: string;
		contentType?: string;
	};

	async function send(file: File, description: string): Promise<void> {
		let jpegs: { view: Blob; thumb: Blob };
		try {
			jpegs = await makeRaceJpegs(file);
		} catch {
			throw new Error('could not be read as a picture (choose JPEG, PNG or WebP)');
		}
		const t = await fetch(resolve('/admin/content/[id]/cover/ticket', { id: articleId }), {
			method: 'POST'
		});
		const ticket = (await t.json()) as Ticket;
		if (!t.ok || !ticket.ticketId || !ticket.viewUploadUrl || !ticket.thumbUploadUrl)
			throw new Error(ticket.message ?? 'the upload could not be started');
		const type = ticket.contentType ?? 'image/jpeg';
		const [a, b] = await Promise.all([
			fetch(ticket.viewUploadUrl, {
				method: 'PUT',
				headers: { 'Content-Type': type },
				body: jpegs.view
			}),
			fetch(ticket.thumbUploadUrl, {
				method: 'PUT',
				headers: { 'Content-Type': type },
				body: jpegs.thumb
			})
		]);
		if (!a.ok || !b.ok) throw new Error('the upload did not finish');
		const c = await fetch(resolve('/admin/content/[id]/cover/confirm', { id: articleId }), {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ ticketId: ticket.ticketId, alt: description })
		});
		const done = (await c.json()) as { message?: string };
		if (!c.ok) throw new Error(done.message ?? 'the picture was not accepted');
	}

	async function choose(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		problem = '';
		const description = alt.trim();
		if (description === '') {
			problem = 'Describe the picture in the box above first, then choose the file again.';
			input.value = '';
			return;
		}
		busy = true;
		status = 'Uploading the photograph…';
		try {
			await send(file, description);
			status = 'Photograph saved.';
			alt = '';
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
	<p class="hint">Photograph upload is not set up yet.</p>
{:else}
	<div class="field">
		<label for="cover-new-alt">
			Description of the {hasCover ? 'new ' : ''}photograph (up to {COVER_ALT_MAX} characters, required)
		</label>
		<input
			id="cover-new-alt"
			type="text"
			maxlength={COVER_ALT_MAX}
			bind:value={alt}
			disabled={busy}
		/>
		<p class="hint">
			Say what the picture shows, for people who cannot see it. For example: “Runners at the start
			of the Tupelo 10K”.
		</p>
	</div>
	<div class="field">
		<label for="cover-file">{hasCover ? 'Replace the photograph' : 'Add a photograph'}</label>
		<input
			id="cover-file"
			type="file"
			accept="image/jpeg,image/png,image/webp"
			onchange={choose}
			disabled={busy}
		/>
		<p class="hint">
			One photograph per article. It is shrunk on your device, and camera details such as location
			are not uploaded.
		</p>
	</div>
	<p role="status" aria-live="polite" class="hint">{status}</p>
	{#if problem}<p class="error" role="alert">{problem}</p>{/if}
{/if}
