<script lang="ts">
	import { resolve } from '$app/paths';
	import EntryFields from '#lib/ui/EntryFields.svelte';
	import '#lib/ui/events.css';
	import '#lib/ui/races.css';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const values = $derived(form?.values ?? data.values);
</script>

<svelte:head><title>Entry of {data.entry.name} | {data.race.name} | Races</title></svelte:head>

<main class="page">
	<p><a href={resolve('/races/[id]', { id: data.race.id })}>Back to {data.race.name}</a></p>
	<h1>Entry of {data.entry.name}</h1>
	{#if data.notice}<p class="notice" role="status">{data.notice}</p>{/if}
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}
	<p class="hint">You are changing another member’s entry. They will see “Added by” on it.</p>
	<EntryFields {values} started={data.started} action="?/save" submitLabel="Save entry" />
	<section class="card" aria-labelledby="h-rm">
		<h2 id="h-rm" style="margin-top:0">Remove this entry</h2>
		<form method="post" action="?/remove">
			<button class="btn secondary" type="submit">Remove {data.entry.name} from this race</button>
		</form>
	</section>
</main>
