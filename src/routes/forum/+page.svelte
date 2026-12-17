<script lang="ts">
	import { resolve } from '$app/paths';
	import '#lib/ui/forum.css';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
</script>

<svelte:head><title>Discussion forum | North Mississippi Endurance</title></svelte:head>

<main class="page wide">
	<h1>Discussion forum</h1>
	<form method="get" action={resolve('/forum/search')} class="search-box" role="search">
		<div class="field">
			<label for="q">Search the forum</label><input id="q" name="q" type="search" maxlength="100" />
		</div>
		<button class="btn secondary" type="submit">Search</button>
	</form>
	{#if data.categories.length === 0}
		<p>There are no discussions you can see yet.</p>
	{:else}
		<ul class="forum-list">
			{#each data.categories as c (c.id)}
				<li>
					<a class="name" href={resolve('/forum/c/[id]', { id: c.id })}>{c.name}</a>
					{#if c.description}<p class="hint" style="margin:0.25rem 0 0">{c.description}</p>{/if}
					<p class="meta" style="margin:0.25rem 0 0">
						{c.topics} discussion{c.topics === 1 ? '' : 's'}{c.lastActivity
							? ` · last activity ${c.lastActivity}`
							: ''}
					</p>
				</li>
			{/each}
		</ul>
	{/if}
</main>
