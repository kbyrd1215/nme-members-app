<script lang="ts">
	import { resolve } from '$app/paths';
	import '#lib/ui/events.css';
	import '#lib/ui/content.css';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	const f = $derived(data.filters);
</script>

<svelte:head><title>News and Blog | Administration</title></svelte:head>

<main class="page wide">
	<h1>News and Blog</h1>
	{#if data.notice}<p class="notice" role="status">{data.notice}</p>{/if}
	<form method="get" action={resolve('/admin/content/new')} class="actions">
		<button class="btn" type="submit" name="kind" value="news">New news item</button>
		<button class="btn" type="submit" name="kind" value="blog">New blog post</button>
	</form>

	<form method="get" class="event-form" role="search" aria-label="Filter articles">
		<div class="field">
			<label for="q">Title contains</label><input
				id="q"
				name="q"
				type="search"
				maxlength="100"
				value={f.q}
			/>
		</div>
		<div class="field">
			<label for="kind">Kind</label>
			<select id="kind" name="kind">
				<option value="" selected={f.kind === ''}>News and Blog</option>
				<option value="news" selected={f.kind === 'news'}>News</option>
				<option value="blog" selected={f.kind === 'blog'}>Blog</option>
			</select>
		</div>
		<div class="field">
			<label for="state">State</label>
			<select id="state" name="state">
				<option value="" selected={f.state === ''}>Drafts and published</option>
				<option value="draft" selected={f.state === 'draft'}>Drafts</option>
				<option value="published" selected={f.state === 'published'}>Published</option>
			</select>
		</div>
		<div class="field">
			<label for="author">Author</label>
			<select id="author" name="author">
				<option value="" selected={f.authorId === ''}>Anyone</option>
				{#each data.authors as a (a.id)}<option value={a.id} selected={f.authorId === a.id}>
						{a.name}
					</option>{/each}
			</select>
		</div>
		<div><button class="btn" type="submit">Filter</button></div>
	</form>
	{#if f.q || f.kind || f.state || f.authorId}<form method="get">
			<button class="btn secondary" type="submit">Clear filters</button>
		</form>{/if}

	<p class="hint">
		{data.total} article{data.total === 1 ? '' : 's'}{data.pages > 1
			? `; page ${data.page} of ${data.pages}`
			: ''}. Most recently changed first.
	</p>
	<table class="simple">
		<thead>
			<tr>
				<th scope="col">Title</th><th scope="col">Kind</th><th scope="col">State</th><th
					scope="col"
				>
					Author
				</th><th scope="col">Publication date</th>
			</tr>
		</thead>
		<tbody>
			{#each data.items as a (a.id)}
				<tr>
					<td><a href={resolve('/admin/content/[id]', { id: a.id })}>{a.title}</a></td>
					<td>{a.kind === 'news' ? 'News' : 'Blog'}</td>
					<td>{a.published ? 'Published' : 'Draft'}</td>
					<td>{a.authorName}</td>
					<td>{a.publishedOn ?? ''}</td>
				</tr>
			{:else}
				<tr><td colspan="5">No articles match.</td></tr>
			{/each}
		</tbody>
	</table>
	{#if data.pages > 1}
		<form method="get" class="pager" aria-label="Pages">
			<input type="hidden" name="q" value={f.q} />
			<input type="hidden" name="kind" value={f.kind} />
			<input type="hidden" name="state" value={f.state} />
			<input type="hidden" name="author" value={f.authorId} />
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
</main>
