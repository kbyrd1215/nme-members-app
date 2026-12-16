<script lang="ts">
	import { resolve } from '$app/paths';
	import CategoryForm from '#lib/ui/CategoryForm.svelte';
	import '#lib/ui/events.css';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const c = $derived(data.c);
	const values = $derived(
		form?.values ?? {
			name: c.name,
			description: c.description,
			sortOrder: String(c.sortOrder),
			viewAll: c.viewAll,
			viewClassificationIds: c.viewClassificationIds,
			viewRoleIds: c.viewRoleIds,
			startRoleIds: c.startRoleIds,
			moderateRoleIds: c.moderateRoleIds
		}
	);
</script>

<svelte:head><title>{c.name} | Forum categories | Administration</title></svelte:head>

<main class="page wide">
	<p><a href={resolve('/admin/forum')}>All categories</a></p>
	<h1>{c.name}</h1>
	{#if c.retired}<p class="badge">Retired</p>{/if}
	{#if data.notice}<p class="notice" role="status">{data.notice}</p>{/if}
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}
	<p class="hint">
		Changing who can view this category changes who can see its {c.topics} discussion{c.topics === 1
			? ''
			: 's'}, in the lists, in search and on the dashboard. Nothing is deleted, and the change
		applies on each member’s next page load.
	</p>
	<CategoryForm
		{values}
		classifications={data.classifications}
		roles={data.roles}
		action="?/save"
		submitLabel="Save changes"
	/>

	<section class="card" aria-labelledby="h-ret">
		<h2 id="h-ret" style="margin-top:0">{c.retired ? 'Restore' : 'Retire'}</h2>
		{#if c.retired}
			<form method="post" action="?/restore">
				<button class="btn" type="submit">Restore this category</button>
			</form>
		{:else}
			<p class="hint">
				A retired category is hidden from members, search and the dashboard. Its {c.topics} discussion{c.topics ===
				1
					? ''
					: 's'}
				{c.topics === 1 ? 'is' : 'are'} kept and come back if you restore it.
			</p>
			<form method="post" action="?/retire">
				<button class="btn secondary" type="submit">Retire this category</button>
			</form>
		{/if}
	</section>
</main>
