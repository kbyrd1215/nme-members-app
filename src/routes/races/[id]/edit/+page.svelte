<script lang="ts">
	import { resolve } from '$app/paths';
	import RaceForm from '#lib/ui/RaceForm.svelte';
	import '#lib/ui/events.css';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const values = $derived(form?.values ?? data.values);
</script>

<svelte:head>
	<title>Edit {data.race.name} | Races | North Mississippi Endurance</title>
</svelte:head>

<main class="page">
	<p><a href={resolve('/races/[id]', { id: data.race.id })}>Back to the race</a></p>
	<h1>Edit this race</h1>
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}
	<p class="hint">Changes here show to every member who joined this race.</p>
	<RaceForm {values} types={data.types} action="?/save" submitLabel="Save changes" />

	<section class="card" aria-labelledby="h-del">
		<h2 id="h-del" style="margin-top:0">Delete this race</h2>
		{#if data.canDelete}
			<p>
				Deleting removes the race and {data.facts.entries === 1
					? 'its 1 member entry'
					: `its ${data.facts.entries} member entries`}{data.facts.photos
					? ` and ${data.facts.photos} photographs`
					: ''}. This cannot be undone.
			</p>
			<form method="post" action="?/delete">
				<p>
					<label>
						<input type="checkbox" name="confirm" value="yes" /> I understand and want to delete this
						race
					</label>
				</p>
				<button class="btn secondary" type="submit">Delete race</button>
			</form>
		{:else}
			<p class="hint">Other members have entered this race, so only a manager can delete it.</p>
		{/if}
	</section>
</main>
