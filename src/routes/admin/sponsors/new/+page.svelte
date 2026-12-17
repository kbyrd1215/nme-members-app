<script lang="ts">
	import { resolve } from '$app/paths';
	import SponsorForm from '#lib/ui/SponsorForm.svelte';
	import '#lib/ui/events.css';
	import type { PageProps } from './$types';
	let { form }: PageProps = $props();
	const values = $derived(form?.values ?? { name: '', description: '', websiteUrl: '', notes: '' });
</script>

<svelte:head><title>Add a sponsor | Administration</title></svelte:head>

<main class="page">
	<p><a href={resolve('/admin/sponsors')}>All sponsors</a></p>
	<h1>Add a sponsor</h1>
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}
	<p class="hint">You can add the logo on the next page, after the sponsor is saved.</p>
	<SponsorForm {values} action="?/create" submitLabel="Add sponsor" />
</main>
