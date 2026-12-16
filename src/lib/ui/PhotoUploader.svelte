<script lang="ts">
	import { resolve } from '$app/paths';
	import { invalidateAll } from '$app/navigation';
	import { makeRaceJpegs } from '#lib/races/photo-resize.js';
	import { MAX_PHOTOS_PER_MEMBER } from '#lib/races/photos.js';
	import '#lib/ui/races.css';

	let { raceId, left, enabled }: { raceId: string; left: number; enabled: boolean } = $props();

	let busy = $state(false);
	let status = $state('');
	let problems = $state<string[]>([]);

	type Ticket = {
		message?: string;
		ticketId?: string;
		viewUploadUrl?: string;
		thumbUploadUrl?: string;
		contentType?: string;
	};

	async function one(file: File): Promise<void> {
		let jpegs: { view: Blob; thumb: Blob };
		try {
			jpegs = await makeRaceJpegs(file);
		} catch {
			throw new Error('could not be read as a picture (choose JPEG, PNG or WebP)');
		}
		const t = await fetch(resolve('/races/[id]/photos/ticket', { id: raceId }), { method: 'POST' });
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
		const c = await fetch(resolve('/races/[id]/photos/confirm', { id: raceId }), {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ ticketId: ticket.ticketId })
		});
		const done = (await c.json()) as { message?: string };
		if (!c.ok) throw new Error(done.message ?? 'the picture was not accepted');
	}

	async function choose(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const files = [...(input.files ?? [])];
		if (files.length === 0) return;
		busy = true;
		problems = [];
		const take = files.slice(0, left);
		if (files.length > take.length)
			problems = [
				`Only ${take.length} of ${files.length} pictures can be added (up to ${MAX_PHOTOS_PER_MEMBER} per race for each member).`
			];
		let added = 0;
		for (const [i, file] of take.entries()) {
			status = `Adding picture ${i + 1} of ${take.length}…`;
			try {
				await one(file);
				added++;
			} catch (e) {
				problems = [
					...problems,
					`${file.name}: ${e instanceof Error ? e.message : 'something went wrong'}.`
				];
			}
		}
		status = added ? `${added} picture${added === 1 ? '' : 's'} added.` : '';
		await invalidateAll();
		busy = false;
		input.value = '';
	}
</script>

<section class="card" aria-labelledby="h-upload">
	<h2 id="h-upload" style="margin-top:0">Add photographs</h2>
	{#if !enabled}
		<p class="hint">Photograph upload is not set up yet.</p>
	{:else if left === 0}
		<p>
			You have added {MAX_PHOTOS_PER_MEMBER} photographs to this race, the most each member can add. Remove
			one to add another.
		</p>
	{:else}
		<p class="hint">
			Add only pictures you are happy for every club member to see, and take care with pictures of
			other people. You can remove your pictures at any time. Pictures are shrunk on your device,
			and camera details such as location are not uploaded. You can add {left} more.
		</p>
		<div class="field">
			<label for="race-photos">Choose pictures</label>
			<input
				id="race-photos"
				type="file"
				accept="image/jpeg,image/png,image/webp"
				multiple
				onchange={choose}
				disabled={busy}
			/>
		</div>
		<p role="status" aria-live="polite" class="hint">{status}</p>
	{/if}
	{#if problems.length}
		<ul class="error upload-list" role="alert">
			{#each problems as m, i (i)}<li>{m}</li>{/each}
		</ul>
	{/if}
</section>
