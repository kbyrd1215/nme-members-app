<script lang="ts">
	import { resolve } from '$app/paths';
	import { formatWhen } from '#lib/ui/format.js';
	import '#lib/ui/notifications.css';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const filters = [
		{ key: 'all', label: 'All' },
		{ key: 'unread', label: 'Unread' },
		{ key: 'read', label: 'Read' }
	];
</script>

<svelte:head><title>Notifications | North Mississippi Endurance</title></svelte:head>

<main class="page wide">
	<h1>Notifications</h1>
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}

	<div class="inbox-tools">
		<form method="get" class="filter-buttons" aria-label="Filter notifications">
			{#each filters as f (f.key)}
				<button
					class={data.filter === f.key ? 'btn' : 'btn secondary'}
					type="submit"
					name="filter"
					value={f.key}
					aria-pressed={data.filter === f.key}
				>
					{f.label}
				</button>
			{/each}
		</form>
		<form method="post" action="?/markAll">
			<input type="hidden" name="filter" value={data.filter} />
			<input type="hidden" name="page" value={data.page} />
			<button class="btn secondary" type="submit">Mark all as read</button>
		</form>
	</div>

	<p class="hint" aria-live="polite">
		{data.total} notification{data.total === 1 ? '' : 's'}{data.pages > 1
			? `; page ${data.page} of ${data.pages}`
			: ''}
	</p>

	{#if data.items.length === 0}
		<p>
			{data.filter === 'unread'
				? 'You have no unread notifications.'
				: data.filter === 'read'
					? 'No read notifications yet.'
					: 'You have no notifications.'}
		</p>
	{:else}
		<ul class="notes">
			{#each data.items as n (n.id)}
				<li class={n.read ? 'note-item' : 'note-item unread'}>
					<h2>{n.title} <span class="badge">{n.read ? 'Read' : 'Unread'}</span></h2>
					<p class="meta">
						{formatWhen(n.createdAt)} · From {n.sender}{n.editedAt
							? ` · Edited ${formatWhen(n.editedAt)}`
							: ''}
					</p>
					<p class="note-body">{n.body}</p>
					<form method="post" action={n.read ? '?/markUnread' : '?/markRead'}>
						<input type="hidden" name="id" value={n.id} />
						<input type="hidden" name="filter" value={data.filter} />
						<input type="hidden" name="page" value={data.page} />
						<button class="btn secondary" type="submit">
							{n.read ? 'Mark as unread' : 'Mark as read'}
						</button>
					</form>
				</li>
			{/each}
		</ul>
	{/if}

	{#if data.pages > 1}
		<form method="get" class="pager" aria-label="Pages">
			<input type="hidden" name="filter" value={data.filter} />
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
	<p><a href={resolve('/')}>Back to Home</a></p>
</main>
