<script lang="ts">
	import { resolve } from '$app/paths';
	import '#lib/ui/content.css';

	type Card = {
		id: string;
		title: string;
		excerpt: string;
		dateText: string;
		authorName: string;
		thumbUrl: string | null;
	};
	let {
		kind,
		items,
		page,
		pages,
		total
	}: { kind: 'news' | 'blog'; items: Card[]; page: number; pages: number; total: number } =
		$props();
	const name = $derived(kind === 'news' ? 'News' : 'Blog');
</script>

<nav class="tabs" aria-label="News and Blog">
	<a href={resolve('/news')} aria-current={kind === 'news' ? 'page' : undefined}>News</a>
	<a href={resolve('/news/blog')} aria-current={kind === 'blog' ? 'page' : undefined}>Blog</a>
</nav>
<h1>{name}</h1>
{#if items.length === 0}
	<p>{kind === 'news' ? 'There is no news yet.' : 'There are no blog posts yet.'}</p>
{:else}
	<p class="hint">
		{total}
		{total === 1 ? 'item' : 'items'}{pages > 1 ? `; page ${page} of ${pages}` : ''}
	</p>
	<ul class="article-cards">
		{#each items as a (a.id)}
			<li class="article-card">
				{#if a.thumbUrl}<img class="article-thumb" src={a.thumbUrl} alt="" loading="lazy" />{/if}
				<div>
					<h2><a href={resolve('/news/a/[id]', { id: a.id })}>{a.title}</a></h2>
					<p class="meta">{a.dateText}{a.dateText ? ' · ' : ''}{a.authorName}</p>
					{#if a.excerpt}<p>{a.excerpt}</p>{/if}
				</div>
			</li>
		{/each}
	</ul>
	{#if pages > 1}
		<form method="get" class="pager" aria-label="Pages">
			{#if page > 1}<button class="btn secondary" type="submit" name="page" value={page - 1}>
					Newer
				</button>{/if}
			{#if page < pages}<button class="btn secondary" type="submit" name="page" value={page + 1}>
					Older
				</button>{/if}
		</form>
	{/if}
{/if}
