<script lang="ts">
	import { resolve } from '$app/paths';
	import '#lib/ui/sponsors.css';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
</script>

<svelte:head><title>Club sponsors | North Mississippi Endurance</title></svelte:head>

<main class="page wide">
	<h1>Club sponsors</h1>
	<p class="hint">Thank you to the businesses and people who support the club.</p>
	{#if data.sponsors.length === 0}
		<p>There are no sponsors to show.</p>
	{:else}
		<ul class="sponsor-grid">
			{#each data.sponsors as s (s.id)}
				<li class="sponsor-card">
					{#if s.logoUrl}<img class="sponsor-logo" src={s.logoUrl} alt="" loading="lazy" />{/if}
					<h2><a href={resolve('/sponsors/[id]', { id: s.id })}>{s.name}</a></h2>
					{#if s.summary}<p>{s.summary}</p>{/if}
					{#if s.websiteUrl}<p>
							<a href={s.websiteUrl} target="_blank" rel="noopener noreferrer external">
								Website<span class="visually-hidden"> of {s.name} (opens in a new tab)</span>
							</a>
						</p>{/if}
				</li>
			{/each}
		</ul>
	{/if}
</main>
