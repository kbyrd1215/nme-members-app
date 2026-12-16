<script lang="ts">
	import { resolve } from '$app/paths';
	import '#lib/ui/events.css';
	import '#lib/ui/races.css';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const p = $derived(data.photo);
</script>

<svelte:head>
	<title>Photograph {p.position} of {p.total} | {data.race.name} | Races</title>
</svelte:head>

<main class="page wide">
	<p><a href={resolve('/races/[id]', { id: data.race.id })}>Back to {data.race.name}</a></p>
	<h1>Photograph {p.position} of {p.total}</h1>
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}
	{#if p.url}
		<img
			class="race-photo"
			src={p.url}
			alt={`Photograph from ${data.race.name}, added by ${p.byName} on ${p.on}`}
			referrerpolicy="no-referrer"
		/>
	{:else}
		<p class="hint">The picture cannot be shown right now.</p>
	{/if}
	<p>Added by {p.byName} on {p.on}</p>
	<nav class="photo-nav" aria-label="Album">
		{#if p.previousId}<a
				class="btn secondary"
				href={resolve('/races/[id]/photos/[photoId]', { id: data.race.id, photoId: p.previousId })}
			>
				Previous
			</a>{/if}
		{#if p.nextId}<a
				class="btn secondary"
				href={resolve('/races/[id]/photos/[photoId]', { id: data.race.id, photoId: p.nextId })}
			>
				Next
			</a>{/if}
	</nav>
	{#if data.canRemove}
		<form method="post" action="?/remove">
			<button class="btn secondary" type="submit">
				{data.byManager ? 'Remove this photograph (manager)' : 'Remove my photograph'}
			</button>
		</form>
	{/if}
</main>
