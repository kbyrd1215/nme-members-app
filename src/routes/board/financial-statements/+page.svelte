<script lang="ts">
	import { groupByYear } from '#lib/documents/present.js';
	import DocumentItem from '#lib/ui/DocumentItem.svelte';
	import '#lib/ui/events.css';
	import '#lib/ui/documents.css';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	const groups = $derived(groupByYear(data.documents));
</script>

<svelte:head><title>Financial statements | North Mississippi Endurance</title></svelte:head>

<main class="page wide">
	<h1>Financial statements</h1>
	{#if groups.length === 0}
		<p>No financial statements have been published yet.</p>
	{:else}
		{#each groups as g (g.year)}
			<section aria-labelledby="y-{g.year}">
				<h2 id="y-{g.year}" class="doc-year">{g.year}</h2>
				<ul class="doc-list">
					{#each g.items as d (d.id)}<DocumentItem doc={d} dateLabel="Period ending" />{/each}
				</ul>
			</section>
		{/each}
	{/if}
</main>
