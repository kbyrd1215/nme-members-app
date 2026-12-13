<script lang="ts">
	import { resolve } from '$app/paths';
	import DocumentItem from '#lib/ui/DocumentItem.svelte';
	import '#lib/ui/events.css';
	import '#lib/ui/documents.css';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
</script>

<svelte:head><title>Club documents | North Mississippi Endurance</title></svelte:head>

<main class="page wide">
	<h1>Club documents</h1>

	<section aria-labelledby="h-bylaws">
		<h2 id="h-bylaws">Bylaws</h2>
		{#if data.bylaws}
			<ul class="doc-list"><DocumentItem doc={data.bylaws} dateLabel="Date of this version" /></ul>
		{:else}
			<p>The bylaws have not been published yet.</p>
		{/if}
	</section>

	<section aria-labelledby="h-general">
		<h2 id="h-general">Documents</h2>
		<form method="get" role="search" aria-label="Search documents">
			<div class="field">
				<label for="q">Title contains</label>
				<input id="q" name="q" type="search" value={data.q} maxlength="100" autocomplete="off" />
			</div>
			<button class="btn secondary" type="submit">Search</button>
			{#if data.q}<a class="btn secondary" href={resolve('/documents')}>Clear search</a>{/if}
		</form>
		<p class="hint" aria-live="polite">
			{data.generalTotal} document{data.generalTotal === 1 ? '' : 's'}{data.generalTotal >
			data.general.length
				? `; showing the newest ${data.general.length}. Search by title to narrow the list.`
				: ''}
		</p>
		{#if data.general.length === 0}
			<p>{data.q ? 'No documents match your search.' : 'No documents have been published yet.'}</p>
		{:else}
			<ul class="doc-list">
				{#each data.general as d (d.id)}<DocumentItem doc={d} dateLabel="Document date" />{/each}
			</ul>
		{/if}
	</section>

	{#if data.showMinutes}
		<section aria-labelledby="h-min">
			<h2 id="h-min">Recent board meeting minutes</h2>
			{#if data.minutes.length === 0}
				<p>No minutes have been published yet.</p>
			{:else}
				<ul class="doc-list">
					{#each data.minutes as d (d.id)}<DocumentItem doc={d} dateLabel="Meeting date" />{/each}
				</ul>
			{/if}
			<p><a href={resolve('/board/minutes')}>All board meeting minutes</a></p>
		</section>
	{/if}

	{#if data.showFinancial}
		<section aria-labelledby="h-fin">
			<h2 id="h-fin">Recent financial statements</h2>
			{#if data.financial.length === 0}
				<p>No financial statements have been published yet.</p>
			{:else}
				<ul class="doc-list">
					{#each data.financial as d (d.id)}<DocumentItem
							doc={d}
							dateLabel="Period ending"
						/>{/each}
				</ul>
			{/if}
			<p><a href={resolve('/board/financial-statements')}>All financial statements</a></p>
		</section>
	{/if}
</main>
