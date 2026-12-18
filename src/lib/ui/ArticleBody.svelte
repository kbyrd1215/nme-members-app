<script lang="ts">
	import { parseBlocks, type Inline } from '#lib/content/format.js';
	import '#lib/ui/content.css';

	let { text }: { text: string } = $props();
	const blocks = $derived(parseBlocks(text));
</script>

<!-- Every run is drawn as an ordinary element, so Svelte escapes the text. Raw HTML is never inserted (decision P9-02). -->
{#snippet runs(nodes: Inline[])}
	{#each nodes as n, i (i)}
		{#if n.t === 'text'}{n.text}{:else if n.t === 'bold'}<strong>
				{@render runs(n.children)}
			</strong>{:else if n.t === 'italic'}<em>{@render runs(n.children)}</em>{:else}<a
				href={n.href}
				target="_blank"
				rel="noopener noreferrer external"
			>
				{n.label}<span class="visually-hidden"> (opens in a new tab)</span>
			</a>{/if}
	{/each}
{/snippet}

<div class="article-body">
	{#each blocks as b, i (i)}
		{#if b.type === 'p'}
			<p>{@render runs(b.inline)}</p>
		{:else if b.type === 'h2'}
			<h2>{@render runs(b.inline)}</h2>
		{:else if b.type === 'h3'}
			<h3>{@render runs(b.inline)}</h3>
		{:else if 'items' in b}
			{#if b.type === 'ul'}
				<ul>
					{#each b.items as item, j (j)}<li>{@render runs(item)}</li>{/each}
				</ul>
			{:else}
				<ol>
					{#each b.items as item, j (j)}<li>{@render runs(item)}</li>{/each}
				</ol>
			{/if}
		{/if}
	{/each}
</div>
