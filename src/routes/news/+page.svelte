<script lang="ts">
	import ArticleList from '#lib/ui/ArticleList.svelte';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
</script>

<svelte:head><title>News | North Mississippi Endurance</title></svelte:head>

<main class="page wide">
	<ArticleList
		kind="news"
		items={data.items}
		page={data.page}
		pages={data.pages}
		total={data.total}
	/>
</main>
