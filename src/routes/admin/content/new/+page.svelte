<script lang="ts">
	import { resolve } from '$app/paths';
	import ArticleForm from '#lib/ui/ArticleForm.svelte';
	import '#lib/ui/events.css';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const kind = $derived(form?.kind ?? data.kind);
	const values = $derived(
		form?.values ?? {
			title: '',
			excerpt: '',
			body: '',
			authorId: data.me,
			publishedOn: '',
			links: []
		}
	);
</script>

<svelte:head>
	<title>New {kind === 'news' ? 'news item' : 'blog post'} | Administration</title>
</svelte:head>

<main class="page wide">
	<p><a href={resolve('/admin/content')}>All articles</a></p>
	<h1>New {kind === 'news' ? 'news item' : 'blog post'}</h1>
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}
	<ArticleForm
		{kind}
		{values}
		authors={data.authors}
		published={false}
		today={data.today}
		action="?/create"
	/>
</main>
