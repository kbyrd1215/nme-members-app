<script lang="ts">
	import { resolve } from '$app/paths';
	import { formatSize } from '#lib/documents/files.js';
	import { KIND_LABELS } from '#lib/documents/kinds.js';
	import { formatDateLong } from '#lib/events/dates.js';
	import '#lib/ui/events.css';
	import '#lib/ui/documents.css';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	const f = $derived(data.filters);
	const GB = 1024 * 1024 * 1024;
</script>

<svelte:head><title>Documents | Administration</title></svelte:head>

<main class="page wide">
	<h1>Documents</h1>
	<p><a class="btn" href={resolve('/admin/documents/new')}>New document</a></p>
	{#if data.notice}<p class="notice" role="status">{data.notice}</p>{/if}

	<div class="storage-meter">
		<label for="used">
			Storage used: {formatSize(data.used.bytes)} in {data.used.files} file{data.used.files === 1
				? ''
				: 's'} and {data.used.photos} photograph{data.used.photos === 1 ? '' : 's'} (free allowance 10
			GB)
		</label><br />
		<progress id="used" max={GB * 10} value={data.used.bytes}></progress>
	</div>

	<form method="get" role="search" aria-label="Filter documents">
		<div class="filter-grid">
			<div class="field">
				<label for="q">Title contains</label><input
					id="q"
					name="q"
					type="search"
					value={f.q}
					autocomplete="off"
				/>
			</div>
			<div class="field">
				<label for="kind">Kind</label>
				<select id="kind" name="kind">
					<option value="">All kinds I manage</option>
					{#each data.kinds as k (k)}<option value={k} selected={f.kind === k}>
							{KIND_LABELS[k]}
						</option>{/each}
				</select>
			</div>
			<div class="field">
				<label for="status">Status</label>
				<select id="status" name="status">
					<option value="all" selected={f.status === 'all'}>Draft and published</option>
					<option value="draft" selected={f.status === 'draft'}>Drafts</option>
					<option value="published" selected={f.status === 'published'}>Published</option>
				</select>
			</div>
			<div class="field">
				<label for="from">From date</label><input
					id="from"
					name="from"
					type="date"
					value={f.from}
				/>
			</div>
			<div class="field">
				<label for="to">To date</label><input id="to" name="to" type="date" value={f.to} />
			</div>
			<div class="field"><button class="btn secondary" type="submit">Apply filters</button></div>
		</div>
	</form>

	<p class="hint" aria-live="polite">
		{data.total} document{data.total === 1 ? '' : 's'}{data.pages > 1
			? `; page ${data.page} of ${data.pages}`
			: ''}
	</p>

	{#if data.rows.length === 0}
		<p>No documents match.</p>
	{:else}
		<table class="simple">
			<thead>
				<tr>
					<th scope="col">Title</th><th scope="col">Kind</th><th scope="col">Date</th><th
						scope="col"
					>
						Current file
					</th><th scope="col">Status</th>
				</tr>
			</thead>
			<tbody>
				{#each data.rows as d (d.id)}
					<tr>
						<td><a href={resolve('/admin/documents/[id]', { id: d.id })}>{d.title}</a></td>
						<td>{KIND_LABELS[d.kind]}</td>
						<td>{formatDateLong(d.documentDate)}</td>
						<td>Version {d.version}, {formatSize(d.size)}</td>
						<td><span class="badge">{d.published ? 'Published' : 'Draft'}</span></td>
					</tr>
				{/each}
			</tbody>
		</table>
	{/if}

	{#if data.pages > 1}
		<form method="get" class="pager" aria-label="Pages">
			<input type="hidden" name="q" value={f.q} /><input
				type="hidden"
				name="kind"
				value={f.kind}
			/><input type="hidden" name="status" value={f.status} />
			<input type="hidden" name="from" value={f.from} /><input
				type="hidden"
				name="to"
				value={f.to}
			/>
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
