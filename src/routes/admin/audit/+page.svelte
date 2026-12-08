<script lang="ts">
	// import { resolve } from '$app/paths';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	const f = $derived(data.filter);
	// function pageHref(n: number): string {
	// 	const p = new URLSearchParams();
	// 	for (const [k, v] of Object.entries(f)) if (v && k !== 'page') p.set(k, String(v));
	// 	p.set('page', String(n));
	// 	return `${resolve('/admin/audit')}?${p.toString()}`;
	// }
</script>

<svelte:head><title>Audit log | Administration</title></svelte:head>

<main class="page wide">
	<h1>Audit log</h1>
	<p>
		A record of significant administrative and security actions. It cannot be edited or deleted.
	</p>

	<form method="get" class="filters" role="search">
		<div class="field">
			<label for="action">Action contains</label><input
				id="action"
				name="action"
				type="text"
				value={f.action}
			/>
		</div>
		<div class="field">
			<label for="actor">Actor member ID</label><input
				id="actor"
				name="actor"
				type="text"
				value={f.actor}
			/>
		</div>
		<div class="field">
			<label for="target">Target ID</label><input
				id="target"
				name="target"
				type="text"
				value={f.target}
			/>
		</div>
		<div class="field">
			<label for="from">From</label><input id="from" name="from" type="date" value={f.from} />
		</div>
		<div class="field">
			<label for="to">To</label><input id="to" name="to" type="date" value={f.to} />
		</div>
		<div class="field"><button class="btn secondary" type="submit">Filter</button></div>
	</form>

	<table class="simple">
		<caption class="hint" style="text-align:left">
			{data.total} entr{data.total === 1 ? 'y' : 'ies'}; page {data.page} of {data.pages}
		</caption>
		<thead>
			<tr>
				<th scope="col">Time (UTC)</th><th scope="col">Who</th><th scope="col">Action</th><th
					scope="col"
				>
					Target
				</th><th scope="col">Detail</th>
			</tr>
		</thead>
		<tbody>
			{#each data.rows as r (r.id)}
				<tr>
					<td>{r.at.replace('T', ' ').slice(0, 19)}</td>
					<td>{r.actor}</td>
					<td><code>{r.action}</code></td>
					<td>{r.target}</td>
					<td><pre class="detail">{r.detail === '{}' ? '' : r.detail}</pre></td>
				</tr>
			{:else}
				<tr><td colspan="5">No entries match.</td></tr>
			{/each}
		</tbody>
	</table>

	<!-- <p>
		{#if data.page > 1}<a href={pageHref(data.page - 1)}>← Newer</a>{/if}
		{#if data.page < data.pages}{data.page > 1 ? ' · ' : ''}<a href={pageHref(data.page + 1)}>
				Older →
			</a>{/if}
	</p> -->

	<form method="get" class="filters">
		<input type="hidden" name="action" value={f.action} />
		<input type="hidden" name="actor" value={f.actor} />
		<input type="hidden" name="target" value={f.target} />
		<input type="hidden" name="from" value={f.from} />
		<input type="hidden" name="to" value={f.to} />
		{#if data.page > 1}
			<button class="btn secondary" type="submit" name="page" value={data.page - 1}>← Newer</button>
		{/if}
		{#if data.page < data.pages}
			<button class="btn secondary" type="submit" name="page" value={data.page + 1}>Older →</button>
		{/if}
	</form>
</main>
