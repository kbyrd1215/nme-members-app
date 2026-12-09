<script lang="ts">
	import { resolve } from '$app/paths';
	import { formatWhen } from '#lib/ui/format.js';
	import '#lib/ui/notifications.css';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
</script>

<svelte:head><title>Notifications | Administration</title></svelte:head>

<main class="page wide">
	<h1>Notifications</h1>
	<p><a class="btn" href={resolve('/admin/notifications/new')}>New notification</a></p>
	<p class="hint">Read counts show how many recipients have read a notification, never who.</p>

	{#if data.rows.length === 0}
		<p>No notifications have been sent yet.</p>
	{:else}
		<table class="simple">
			<thead>
				<tr>
					<th scope="col">Title</th><th scope="col">Sent to</th><th scope="col">From</th><th
						scope="col"
					>
						Date
					</th><th scope="col">Status</th><th scope="col">Read</th>
				</tr>
			</thead>
			<tbody>
				{#each data.rows as r (r.id)}
					<tr>
						<td><a href={resolve('/admin/notifications/[id]', { id: r.id })}>{r.title}</a></td>
						<td>{r.audienceSummary}</td>
						<td>{r.sender}</td>
						<td>{formatWhen(r.createdAt)}</td>
						<td><span class="badge">{r.status}</span></td>
						<td>{r.read} of {r.recipients}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	{/if}

	{#if data.pages > 1}
		<form method="get" class="pager" aria-label="Pages">
			{#if data.page > 1}<button
					class="btn secondary"
					type="submit"
					name="page"
					value={data.page - 1}
				>
					Previous
				</button>{/if}
			<span class="hint">Page {data.page} of {data.pages}</span>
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
