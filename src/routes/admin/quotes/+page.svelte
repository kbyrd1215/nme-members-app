<script lang="ts">
	import { resolve } from '$app/paths';
	import '#lib/ui/dashboard.css';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Quotes | Administration</title></svelte:head>

<main class="page wide">
	<h1>Quotes</h1>
	<p>
		The dashboard shows one random <em>active</em> quote each time a member opens it. Switch a quote off
		to hide it without deleting it.
	</p>
	{#if data.notice}<p class="notice" role="status">{data.notice}</p>{/if}
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}

	<section class="card" aria-labelledby="h-add">
		<h2 id="h-add" style="margin-top:0">Add a quote</h2>
		<form method="post" action="?/create">
			<div class="field">
				<label for="text">Quote (up to {data.limits.text} characters)</label>
				<textarea id="text" name="text" rows="3" maxlength={data.limits.text} required
					>{form?.values?.text ?? ''}</textarea
				>
			</div>
			<div class="field">
				<label for="author">Author (optional, up to {data.limits.author} characters)</label>
				<input
					id="author"
					name="author"
					type="text"
					maxlength={data.limits.author}
					value={form?.values?.author ?? ''}
				/>
			</div>
			<button class="btn" type="submit">Add quote</button>
		</form>
	</section>

	<form method="get" class="filters" role="search">
		<div class="field">
			<label for="q">Search quotes and authors</label>
			<input id="q" name="q" type="search" value={data.q} autocomplete="off" />
		</div>
		<div class="field"><button class="btn secondary" type="submit">Search</button></div>
	</form>

	<p class="hint" aria-live="polite">
		{data.total} quote{data.total === 1 ? '' : 's'}, {data.activeTotal} active{data.pages > 1
			? `; page ${data.page} of ${data.pages}`
			: ''}
	</p>

	{#if data.rows.length === 0}
		<p>No quotes {data.q ? 'match that search' : 'yet'}.</p>
	{:else}
		<table class="simple">
			<thead>
				<tr>
					<th scope="col">Quote</th><th scope="col">Author</th><th scope="col">Status</th><th
						scope="col"
					>
						<span class="visually-hidden">Actions</span>
					</th>
				</tr>
			</thead>
			<tbody>
				{#each data.rows as r (r.id)}
					<tr>
						<td class="quote-cell">{r.text}</td>
						<td>{r.author ?? '—'}</td>
						<td><span class="badge">{r.active ? 'active' : 'off'}</span></td>
						<td class="row-actions">
							<a href={resolve('/admin/quotes/[id]', { id: r.id })}>Edit</a>
							<form method="post" action="?/setActive">
								<input type="hidden" name="id" value={r.id} />
								<input type="hidden" name="active" value={r.active ? 'false' : 'true'} />
								<button class="btn secondary" type="submit">
									{r.active ? 'Switch off' : 'Switch on'}
								</button>
							</form>
							<form
								method="post"
								action="?/remove"
								onsubmit={(e) => {
									if (!confirm('Delete this quote permanently?')) e.preventDefault();
								}}
							>
								<input type="hidden" name="id" value={r.id} />
								<button class="btn secondary" type="submit">Delete</button>
							</form>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	{/if}

	{#if data.pages > 1}
		<form method="get" class="pager" aria-label="Pages">
			<input type="hidden" name="q" value={data.q} />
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
