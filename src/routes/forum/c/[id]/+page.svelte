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
	{#if data.notice}<p class="notice" role="status">{data.notice}</p>{/if}
	<form method="get" action={resolve('/forum/search')} class="search-box" role="search">
		<div class="field">
			<label for="q">Search the forum</label><input id="q" name="q" type="search" maxlength="100" />
		</div>
		<button class="btn secondary" type="submit">Search</button>
	</form>
	{#if data.canModerate}<p>
			<a href={resolve('/forum/c/[id]/removed', { id: data.category.id })}>Removed items</a>
		</p>{/if}
	{#if data.canStart}<p>
			<a class="btn" href={resolve('/forum/c/[id]/new', { id: data.category.id })}>
				New discussion
			</a>
		</p>{/if}

	{#if data.topics.length === 0}
		<p>No discussions yet.</p>
	{:else}
		<table class="simple">
			<thead>
				<tr>
					<th scope="col">Discussion</th><th scope="col">Started by</th><th scope="col">
						Replies
					</th><th scope="col">Last activity</th>
				</tr>
			</thead>
			<tbody>
				{#each data.topics as t (t.id)}
					<tr>
						<td><a href={resolve('/forum/t/[id]', { id: t.id })}>{t.title}</a></td>
						<td>{t.authorName}</td>
						<td>{t.replies}</td>
						<td>{t.lastActivity}<br /><span class="meta">by {t.lastPosterName}</span></td>
					</tr>
				{/each}
			</tbody>
		</table>
		{#if data.pages > 1}
			<form method="get" class="pager" aria-label="Pages">
				<span class="hint">Page {data.page} of {data.pages}</span>
				{#if data.page > 1}<button
						class="btn secondary"
						type="submit"
						name="page"
						value={data.page - 1}
					>
						Previous
					</button>{/if}
				{#if data.page < data.pages}<button
						class="btn secondary"
						type="submit"
						name="page"
						value={data.page + 1}
					>
						Next
					</button>{/if}
			</form>
		{/if}
	{/if}
</main>
