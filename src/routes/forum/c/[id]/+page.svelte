<script lang="ts">
	import { resolve } from '$app/paths';
	import '#lib/ui/forum.css';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.category.name} | Discussion forum | North Mississippi Endurance</title>
</svelte:head>

<main class="page wide">
	<p><a href={resolve('/forum')}>All categories</a></p>
	<h1>{data.category.name}</h1>
	{#if data.category.description}<p class="hint">{data.category.description}</p>{/if}
	<p>No discussions yet.</p>
</main>
