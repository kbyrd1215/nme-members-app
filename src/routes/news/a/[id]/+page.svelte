<script lang="ts">
	import { resolve } from '$app/paths';
	import ArticleBody from '#lib/ui/ArticleBody.svelte';
	import '#lib/ui/content.css';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	const a = $derived(data.article);
</script>

<svelte:head>
	<title>{a.title} | {a.kind === 'news' ? 'News' : 'Blog'} | North Mississippi Endurance</title>
</svelte:head>

<main class="page">
	<p>
		<a href={a.kind === 'news' ? resolve('/news') : resolve('/news/blog')}>
			Back to {a.kind === 'news' ? 'News' : 'Blog'}
		</a>
	</p>
	<article>
		<h1>{a.title}</h1>
		<p class="meta">{a.dateText}{a.dateText ? ' · ' : ''}{a.authorName}</p>
		{#if a.coverUrl}<img class="article-cover" src={a.coverUrl} alt={a.coverAlt} />{/if}
		<ArticleBody text={a.body} />
		{#if a.links.length > 0}
			<h2 class="visually-hidden">Links</h2>
			<ul class="article-links">
				{#each a.links as l, i (i)}
					<li>
						<a href={l.url} target="_blank" rel="noopener noreferrer external">
							{l.label}<span class="visually-hidden"> (opens in a new tab)</span>
						</a>
					</li>
				{/each}
			</ul>
		{/if}
	</article>
</main>
