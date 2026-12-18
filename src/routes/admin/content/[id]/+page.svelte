<script lang="ts">
	import { resolve } from '$app/paths';
	import ArticleForm from '#lib/ui/ArticleForm.svelte';
	import '#lib/ui/events.css';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const a = $derived(data.a);
	const values = $derived(
		form?.values ?? {
			title: a.title,
			excerpt: a.excerpt,
			body: a.body,
			authorId: a.authorId,
			publishedOn: a.publishedOn,
			links: a.links
		}
	);
</script>

<svelte:head><title>{a.title} | News and Blog | Administration</title></svelte:head>

<main class="page wide">
	<p><a href={resolve('/admin/content')}>All articles</a></p>
	<h1>{a.title}</h1>
	<p class="badge">
		{a.kind === 'news' ? 'News' : 'Blog'} · {a.published
			? 'Published'
			: 'Draft (members cannot see it)'}
	</p>
	{#if a.published}<p>
			<a href={resolve('/news/a/[id]', { id: a.id })}>See it as members do</a>
		</p>{/if}
	{#if data.notice}<p class="notice" role="status">{data.notice}</p>{/if}
	{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}
	<ArticleForm
		kind={a.kind}
		{values}
		authors={data.authors}
		published={a.published}
		today={data.today}
		action="?/save"
	/>

	{#if a.published}
		<section class="card" aria-labelledby="h-unpub">
			<h2 id="h-unpub" style="margin-top:0">Unpublish</h2>
			<p class="hint">
				Members can no longer see it. The text is kept and you can publish it again.
			</p>
			<form method="post" action="?/unpublish">
				<button class="btn secondary" type="submit">Unpublish</button>
			</form>
		</section>
	{/if}

	<section class="card" aria-labelledby="h-del">
		<h2 id="h-del" style="margin-top:0">Delete</h2>
		<p>
			{a.published
				? 'This article is published. Deleting removes it for members immediately and cannot be undone.'
				: 'Deleting is permanent.'} Use Unpublish instead if you may want it back.
		</p>
		<form method="post" action="?/delete">
			<p>
				<label>
					<input type="checkbox" name="confirm" value="yes" /> I understand and want to delete this article
				</label>
			</p>
			<button class="btn secondary" type="submit">Delete article</button>
		</form>
	</section>
</main>
