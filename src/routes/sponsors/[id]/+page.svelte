<script lang="ts">
	import { resolve } from '$app/paths';
	import '#lib/ui/sponsors.css';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	const s = $derived(data.s);
</script>

<svelte:head><title>{s.name} | Club sponsors | North Mississippi Endurance</title></svelte:head>

<main class="page">
	<p><a href={resolve('/sponsors')}>All sponsors</a></p>
	<h1>{s.name}</h1>
	{#if s.logoUrl}<p>
			<img class="sponsor-logo-large" src={s.logoUrl} alt="Logo of {s.name}" />
		</p>{/if}
	{#if s.description}<p class="sponsor-text">{s.description}</p>{/if}
	{#if s.websiteUrl}<p>
			<a class="btn" href={s.websiteUrl} target="_blank" rel="noopener noreferrer external">
				Visit the website<span class="visually-hidden"> of {s.name} (opens in a new tab)</span>
			</a>
		</p>{/if}
</main>
