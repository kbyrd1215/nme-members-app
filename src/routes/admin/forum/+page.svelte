<script lang="ts">
	import { resolve } from '$app/paths';
	import '#lib/ui/events.css';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
</script>

<svelte:head><title>Forum categories | Administration</title></svelte:head>

<main class="page wide">
	<h1>Forum categories</h1>
	{#if data.notice}<p class="notice" role="status">{data.notice}</p>{/if}
	<p><a class="btn" href={resolve('/admin/forum/new')}>Add a category</a></p>

	<table class="simple">
		<thead>
			<tr>
				<th scope="col">Category</th><th scope="col">Order</th><th scope="col">Discussions</th><th
					scope="col"
				>
					Who can view
				</th><th scope="col">Status</th>
			</tr>
		</thead>
		<tbody>
			{#each data.categories as c (c.id)}
				<tr>
					<td><a href={resolve('/admin/forum/[id]', { id: c.id })}>{c.name}</a></td>
					<td>{c.sortOrder}</td>
					<td>{c.topics}</td>
					<td>{c.viewText}</td>
					<td>{c.retired ? 'Retired' : 'Active'}</td>
				</tr>
			{:else}
				<tr><td colspan="5">There are no categories yet.</td></tr>
			{/each}
		</tbody>
	</table>
</main>
