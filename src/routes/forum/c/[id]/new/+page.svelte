<script lang="ts">
	import { resolve } from '$app/paths';
	import { BODY_MAX, TITLE_MAX } from '#lib/forum/limits.js';
	import '#lib/ui/events.css';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const values = $derived(form?.values ?? { title: '', body: '' });
</script>

<svelte:head><title>New discussion | {data.category.name} | Discussion forum</title></svelte:head>

<main class="page">
	<p>
		<a href={resolve('/forum/c/[id]', { id: data.category.id })}>Back to {data.category.name}</a>
	</p>
	<h1>New discussion in {data.category.name}</h1>
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}
	<form method="post" action="?/create" class="event-form">
		<div class="field">
			<label for="title">Title (up to {TITLE_MAX} characters)</label><input
				id="title"
				name="title"
				type="text"
				maxlength={TITLE_MAX}
				required
				value={values.title}
			/>
		</div>
		<div class="field">
			<label for="body">Your post (plain text, up to {BODY_MAX} characters)</label><textarea
				id="body"
				name="body"
				rows="8"
				maxlength={BODY_MAX}
				required>{values.body}</textarea
			>
		</div>
		<div><button class="btn" type="submit">Post discussion</button></div>
	</form>
</main>
