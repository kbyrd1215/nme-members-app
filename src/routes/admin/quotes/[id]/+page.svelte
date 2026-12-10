<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Edit quote | Administration</title></svelte:head>

<main class="page wide">
	<p><a href={resolve('/admin/quotes')}>All quotes</a></p>
	<h1>Edit quote</h1>
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}
	<form method="post" action="?/save">
		<div class="field">
			<label for="text">Quote (up to {data.limits.text} characters)</label>
			<textarea id="text" name="text" rows="3" maxlength={data.limits.text} required
				>{form?.values?.text ?? data.q.text}</textarea
			>
		</div>
		<div class="field">
			<label for="author">Author (optional)</label>
			<input
				id="author"
				name="author"
				type="text"
				maxlength={data.limits.author}
				value={form?.values?.author ?? data.q.author ?? ''}
			/>
		</div>
		<button class="btn" type="submit">Save</button>
		<a href={resolve('/admin/quotes')}>Cancel</a>
	</form>
</main>
