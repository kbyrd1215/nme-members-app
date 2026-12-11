<script lang="ts">
	import { resolve } from '$app/paths';
	import { emptyEventForm } from '#lib/events/form.js';
	import EventForm from '#lib/ui/EventForm.svelte';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const values = $derived(form?.values ?? emptyEventForm());
</script>

<svelte:head><title>New event | Administration</title></svelte:head>

<main class="page wide">
	<p><a href={resolve('/admin/events')}>All events</a></p>
	<h1>New event</h1>
	<p class="hint">The event is saved as a draft. Members cannot see it until you publish it.</p>
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}
	<EventForm {values} types={data.types} action="?/create" submitLabel="Save draft" />
</main>
