<script lang="ts">
	import { resolve } from '$app/paths';
	import CategoryForm from '#lib/ui/CategoryForm.svelte';
	import '#lib/ui/events.css';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const values = $derived(
		form?.values ?? {
			name: '',
			description: '',
			sortOrder: '0',
			viewAll: false,
			viewClassificationIds: [],
			viewRoleIds: [],
			startRoleIds: [],
			moderateRoleIds: []
		}
	);
</script>

<svelte:head><title>Add a forum category | Administration</title></svelte:head>

<main class="page wide">
	<p><a href={resolve('/admin/forum')}>All categories</a></p>
	<h1>Add a forum category</h1>
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}
	<p class="hint">A new category is visible to nobody until you choose who can view it.</p>
	<CategoryForm
		{values}
		classifications={data.classifications}
		roles={data.roles}
		action="?/create"
		submitLabel="Add category"
	/>
</main>
