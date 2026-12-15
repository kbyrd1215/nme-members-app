<script lang="ts">
	import { resolve } from '$app/paths';
	import { formatDateRange } from '#lib/events/dates.js';
	import { emptyRaceForm } from '#lib/races/rules.js';
	import RaceForm from '#lib/ui/RaceForm.svelte';
	import TypePill from '#lib/ui/TypePill.svelte';
	import '#lib/ui/events.css';
	import '#lib/ui/races.css';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const values = $derived(form?.values ?? emptyRaceForm());
	const similar = $derived(form?.similar ?? []);
</script>

<svelte:head><title>Add a race | North Mississippi Endurance</title></svelte:head>

<main class="page">
	<p><a href={resolve('/races')}>All races</a></p>
	<h1>Add a race</h1>
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}

	{#if similar.length}
		<section class="card" aria-labelledby="h-similar">
			<h2 id="h-similar" style="margin-top:0">Is it one of these?</h2>
			<p>
				These races are already in the list. If yours is one of them, open it and join instead, so
				everyone who ran it is on the same race.
			</p>
			<ul class="race-matches">
				{#each similar as r (r.id)}
					<li>
						<TypePill label={r.typeLabel} color={r.typeColor} name={r.typeName} />
						<a href={resolve('/races/[id]', { id: r.id })}>{r.name}</a>
						<span class="meta">{formatDateRange(r)}{r.location ? ` · ${r.location}` : ''}</span>
					</li>
				{/each}
			</ul>
			<p class="hint">If it is a different race, check the details below and add it.</p>
		</section>
	{/if}

	<RaceForm
		{values}
		types={data.types}
		action="?/create"
		submitLabel={similar.length ? 'Add this race anyway' : 'Add race'}
		confirming={similar.length > 0}
	/>
</main>
