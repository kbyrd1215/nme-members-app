<script lang="ts">
	import { resolve } from '$app/paths';
	import '#lib/ui/forum.css';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
</script>

<svelte:head><title>Search the forum | North Mississippi Endurance</title></svelte:head>

<main class="page wide">
	<p><a href={resolve('/forum')}>All categories</a></p>
	<h1>Search the forum</h1>
	<form method="get" class="search-box" role="search">
		<div class="field">
			<label for="q">Words to find</label><input
				id="q"
				name="q"
				type="search"
				maxlength="100"
				value={data.q}
			/>
		</div>
		<button class="btn" type="submit">Search</button>
	</form>
	<p class="hint">
		Use quotes for an exact phrase and a minus sign to leave a word out, for example "long run"
		-relay.
	</p>

	{#if data.searched}
		<h2>{data.total} discussion{data.total === 1 ? '' : 's'} found</h2>
		{#if data.hits.length > 0}
			<table class="simple">
				<thead>
					<tr>
						<th scope="col">Discussion</th><th scope="col">Category</th><th scope="col">
							Started by
						</th><th scope="col">Replies</th>
					</tr>
				</thead>
				<tbody>
					{#each data.hits as h (h.id)}
						<tr>
							<td>
								<a href={resolve('/forum/t/[id]', { id: h.id })}>{h.title}</a><br /><span
									class="meta"
								>
									{h.started}
								</span>
							</td>
							<td>{h.categoryName}</td>
							<td>{h.authorName}</td>
							<td>{h.replies}</td>
						</tr>
					{/each}
				</tbody>
			</table>
			{#if data.pages > 1}
				<form method="get" class="pager" aria-label="Pages">
					<input type="hidden" name="q" value={data.q} />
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
	{/if}
</main>
